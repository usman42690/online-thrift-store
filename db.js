// Database setup: SQLite file "store.db", creates tables + sample items once.
// Uses Node's built-in SQLite — no extra package needed.
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("store.db");

db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  price INTEGER NOT NULL,          -- price in PKR
  size TEXT DEFAULT '',
  condition TEXT DEFAULT 'Used',
  category TEXT DEFAULT 'Other',
  description TEXT DEFAULT '',
  image_url TEXT NOT NULL,
  sold INTEGER DEFAULT 0           -- 0 = available, 1 = sold (only 1 piece each)
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

// Group several statements so they all succeed or fail together
function transaction(fn) {
  return (...args) => {
    db.exec("BEGIN");
    try {
      const result = fn(...args);
      db.exec("COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  };
}

// Add sample items the first time the database is created
const count = db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
if (count === 0) {
  const samples = [
    {
      name: "Classic Blue Denim Jeans",
      price: 1500, size: "32", condition: "Like New", category: "Jeans",
      description: "Barely worn straight-fit jeans in classic blue denim. No stains or tears.",
      image_url: "https://images.pexels.com/photos/10133274/pexels-photo-10133274.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
    },
    {
      name: "Vintage Brown Leather Jacket",
      price: 4500, size: "M", condition: "Good", category: "Jackets",
      description: "Aged leather jacket with a soft lining. Small scuff on the left sleeve.",
      image_url: "https://images.pexels.com/photos/8113002/pexels-photo-8113002.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
    },
    {
      name: "Red Canvas Sneakers",
      price: 1200, size: "42", condition: "Fair", category: "Shoes",
      description: "Bright red sneakers, soles have light wear. Cleaned and ready to wear.",
      image_url: "https://images.pexels.com/photos/1027130/pexels-photo-1027130.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
    },
    {
      name: "Floral Summer Dress",
      price: 1800, size: "M", condition: "Like New", category: "Dresses",
      description: "Light cotton floral dress, perfect for summer. Worn once for a wedding.",
      image_url: "https://images.pexels.com/photos/36594454/pexels-photo-36594454.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
    },
    {
      name: "Leather Handbag",
      price: 2200, size: "One Size", condition: "Good", category: "Bags",
      description: "Roomy brown handbag with inner pocket and working zipper.",
      image_url: "https://images.pexels.com/photos/35666033/pexels-photo-35666033.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
    },
    {
      name: "Striped Knit Sweater",
      price: 950, size: "L", condition: "Good", category: "Sweaters",
      description: "Warm blue and white striped sweater. Soft and cosy, no pilling.",
      image_url: "https://images.pexels.com/photos/45982/pexels-photo-45982.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
    }
  ];
  const insert = db.prepare(
    "INSERT INTO products (name, price, size, condition, category, description, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  for (const s of samples) {
    insert.run(s.name, s.price, s.size, s.condition, s.category, s.description, s.image_url);
  }
  console.log("Added sample products to the database.");
}

module.exports = db;
module.exports.transaction = transaction;
