// Thrift store server: Express + SQLite (better-sqlite3)
require("./env-loader");
const express = require("express");
const crypto = require("crypto");
const path = require("path");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

if (!ADMIN_PASSWORD_HASH) {
  console.error("Missing ADMIN_PASSWORD_HASH in .env — admin login is disabled.");
}

// Check a password against the stored scrypt hash (constant-time compare)
function passwordMatches(password) {
  if (!ADMIN_PASSWORD_HASH || typeof password !== "string") return false;
  const [scheme, salt, hash] = ADMIN_PASSWORD_HASH.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const attempt = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, "hex");
  return attempt.length === stored.length && crypto.timingSafeEqual(attempt, stored);
}

// --- admin sessions + failed login limit ---
// Tokens live in memory only; a restart logs everyone out (fine for this app).
const sessions = new Set();
const failedLogins = new Map(); // ip -> { count, until }

function isLockedOut(ip) {
  // An entry with until=0 is still counting failures (no lock yet).
  const entry = failedLogins.get(ip);
  if (!entry) return false;
  if (entry.until !== 0 && entry.until <= Date.now()) {
    failedLogins.delete(ip); // lock expired
    return false;
  }
  return entry.until > Date.now();
}

function recordFailedLogin(ip) {
  const entry = failedLogins.get(ip) || { count: 0, until: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILED_LOGINS) {
    entry.until = Date.now() + LOCK_MINUTES * 60 * 1000;
    entry.count = 0;
  }
  failedLogins.set(ip, entry);
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- admin login: password -> single-use session token ---
app.post("/api/admin/login", (req, res) => {
  const ip = req.ip;
  if (isLockedOut(ip)) {
    return res.status(429).json({ error: `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.` });
  }
  if (!passwordMatches(req.body.password)) {
    recordFailedLogin(ip);
    return res.status(401).json({ error: "Wrong password" });
  }
  failedLogins.delete(ip);
  const token = crypto.randomBytes(32).toString("hex");
  sessions.add(token);
  res.json({ ok: true, token });
});

// Server-side check for every admin API call: valid session token required.
// Express middleware style: calls next() when logged in, sends 401 otherwise.
function checkAdmin(req, res, next) {
  const token = req.get("Authorization");
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: "Please log in as admin" });
  }
  next();
}

app.post("/api/admin/logout", checkAdmin, (req, res) => {
  sessions.delete(req.get("Authorization"));
  res.json({ ok: true });
});

// --- products ---
// List products, with optional search + filters
app.get("/api/products", (req, res) => {
  let sql = "SELECT * FROM products WHERE 1=1";
  const args = [];
  if (req.query.q) {
    sql += " AND (name LIKE ? OR description LIKE ?)";
    args.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  for (const col of ["category", "size", "condition"]) {
    if (req.query[col]) {
      sql += ` AND ${col} = ?`;
      args.push(req.query[col]);
    }
  }
  sql += " ORDER BY id DESC";
  res.json(db.prepare(sql).all(...args));
});

app.get("/api/products/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });
  res.json(row);
});

// --- orders ---
// Place an order. Product must still be in stock (only 1 piece each).
app.post("/api/orders", (req, res) => {
  const { product_id, name, phone, address } = req.body;
  if (!name || !phone || !address) {
    return res.status(400).json({ error: "Please fill in name, phone and address" });
  }
  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(product_id);
  if (!product) return res.status(404).json({ error: "Product not found" });
  if (product.sold) return res.status(400).json({ error: "Sorry, this item is already sold" });

  const placeOrder = db.transaction(() => {
    db.prepare("UPDATE products SET sold = 1 WHERE id = ? AND sold = 0").run(product_id);
    return db
      .prepare("INSERT INTO orders (product_id, name, phone, address) VALUES (?, ?, ?, ?)")
      .run(product_id, name, phone, address);
  });
  const result = placeOrder();
  res.json({ ok: true, order_id: result.lastInsertRowid });
});

// List orders with product info (admin only)
app.get("/api/orders", checkAdmin, (req, res) => {
  const sql = `SELECT o.*, p.name AS product_name, p.price
               FROM orders o JOIN products p ON p.id = o.product_id
               ORDER BY o.id DESC`;
  res.json(db.prepare(sql).all());
});

app.post("/api/products", checkAdmin, (req, res) => {
  const { name, price, size, condition, category, description, image_url } = req.body;
  if (!name || !price || !image_url) {
    return res.status(400).json({ error: "Name, price and image URL are required" });
  }
  const result = db
    .prepare(`INSERT INTO products (name, price, size, condition, category, description, image_url)
              VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(name, price, size || "", condition || "Used", category || "Other", description || "", image_url);
  res.json({ ok: true, id: result.lastInsertRowid });
});

app.put("/api/products/:id", checkAdmin, (req, res) => {
  const { name, price, size, condition, category, description, image_url, sold } = req.body;
  const result = db
    .prepare(`UPDATE products SET name=?, price=?, size=?, condition=?, category=?, description=?, image_url=?, sold=?
              WHERE id=?`)
    .run(name, price, size || "", condition || "Used", category || "Other", description || "", image_url, sold ? 1 : 0, req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

// Mark a sold item as available again (e.g. order was cancelled).
// Also removes that order record so it no longer shows in the orders list.
app.post("/api/products/:id/release", checkAdmin, (req, res) => {
  const result = db.prepare("UPDATE products SET sold = 0 WHERE id = ? AND sold = 1").run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Item not found or already available" });
  db.prepare("DELETE FROM orders WHERE product_id = ?").run(req.params.id);
  res.json({ ok: true });
});

app.delete("/api/products/:id", checkAdmin, (req, res) => {
  const result = db.prepare("DELETE FROM products WHERE id = ?").run(req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Not found" });
  res.json({ ok: true });
});

// Serve product page HTML for /product/123 links
app.get("/product/:id", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "product.html"));
});

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.listen(PORT, () => {
  console.log(`Thrift store running: http://localhost:${PORT}`);
});
