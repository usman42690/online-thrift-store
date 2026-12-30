// Admin page: login, manage products, view orders
let token = sessionStorage.getItem("adminToken") || "";
let products = [];

const $ = (id) => document.getElementById(id);

function authHeaders() {
  return { "Content-Type": "application/json", Authorization: token };
}
function formatPKR(n) {
  return "Rs " + Number(n).toLocaleString("en-PK");
}

// --- login / logout ---
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await fetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: $("password").value }),
  });
  const data = await res.json();
  if (res.ok) {
    token = data.token;
    sessionStorage.setItem("adminToken", token);
    $("password").value = "";
    showPanel();
  } else {
    $("login-msg").innerHTML = `<p class="msg msg-err">${data.error}</p>`;
  }
});

$("logout-btn").addEventListener("click", async () => {
  await fetch("/api/admin/logout", { method: "POST", headers: authHeaders() });
  sessionStorage.removeItem("adminToken");
  window.location.reload();
});

function showPanel() {
  $("login").hidden = true;
  $("panel").hidden = false;
  loadAll();
}

// --- load data ---
async function loadAll() {
  const [pRes, oRes] = await Promise.all([
    fetch("/api/products"),
    fetch("/api/orders", { headers: authHeaders() }),
  ]);
  products = await pRes.json();
  renderProducts();
  renderOrders(oRes.ok ? await oRes.json() : []);
}

function renderProducts() {
  $("products-list").innerHTML =
    '<div class="grid">' +
    products
      .map(
        (p) => `
    <div class="card">
      <img src="${p.image_url}" alt="${p.name}" />
      <div class="card-body">
        <h3>${p.name}</h3>
        <div class="price">${formatPKR(p.price)}</div>
        <div class="meta">${p.category} &middot; ${p.size || "N/A"} &middot; ${p.condition}
          ${p.sold ? '<span class="badge badge-sold">Sold</span>' : ""}</div>
        <div style="display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap;">
          <button class="btn btn-outline" style="padding: 6px 12px;" onclick='startEdit(${JSON.stringify(p)})'>Edit</button>
          <button class="btn btn-danger" style="padding: 6px 12px;" onclick="deleteItem(${p.id})">Delete</button>
          ${p.sold ? `<button class="btn" style="padding: 6px 12px;" onclick="releaseItem(${p.id}, '${p.name.replace(/'/g, "\\'")}')">Mark as Available</button>` : ""}
        </div>
      </div>
    </div>`
      )
      .join("") +
    "</div>";
}

function renderOrders(orders) {
  if (orders.length === 0) {
    $("orders-list").innerHTML = '<p class="empty">No orders yet.</p>';
    return;
  }
  $("orders-list").innerHTML =
    "<table style='width:100%; background:#fff; border-collapse: collapse;'>" +
    "<tr style='text-align:left;'><th style='padding:8px;'>Order</th><th>Item</th><th>Customer</th><th>Phone</th><th>Address</th><th>Date</th></tr>" +
    orders
      .map(
        (o) => `
      <tr style="border-top: 1px solid var(--line);">
        <td style="padding:8px;">#${o.id}</td>
        <td>${o.product_name} (${formatPKR(o.price)})</td>
        <td>${o.name}</td>
        <td>${o.phone}</td>
        <td>${o.address}</td>
        <td>${o.created_at}</td>
      </tr>`
      )
      .join("") +
    "</table>";
}

// --- add / edit / delete ---
$("item-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const editId = $("edit-id").value;
  const body = {
    name: $("f-name").value,
    price: Number($("f-price").value),
    size: $("f-size").value,
    condition: $("f-condition").value,
    category: $("f-category").value,
    description: $("f-desc").value,
    image_url: $("f-image").value,
  };
  const existing = products.find((p) => p.id === Number(editId));
  if (existing) body.sold = existing.sold;

  const res = await fetch(editId ? "/api/products/" + editId : "/api/products", {
    method: editId ? "PUT" : "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  if (res.ok) {
    e.target.reset();
    $("edit-id").value = "";
    $("form-title").textContent = "Add new item";
    $("cancel-edit").hidden = true;
    loadAll();
  } else {
    const data = await res.json();
    alert(data.error || "Could not save item");
  }
});

function startEdit(p) {
  $("edit-id").value = p.id;
  $("f-name").value = p.name;
  $("f-price").value = p.price;
  $("f-size").value = p.size || "";
  $("f-condition").value = p.condition;
  $("f-category").value = p.category;
  $("f-desc").value = p.description || "";
  $("f-image").value = p.image_url;
  $("form-title").textContent = "Edit item #" + p.id;
  $("cancel-edit").hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

$("cancel-edit").addEventListener("click", () => {
  $("item-form").reset();
  $("edit-id").value = "";
  $("form-title").textContent = "Add new item";
  $("cancel-edit").hidden = true;
});

async function deleteItem(id) {
  if (!confirm("Delete this item?")) return;
  const res = await fetch("/api/products/" + id, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) alert("Could not delete item");
  loadAll();
}

// Mark a sold item as available again (cancelled order)
async function releaseItem(id, name) {
  if (!confirm(`Mark "${name}" as available again? Its order will be removed.`)) return;
  const res = await fetch(`/api/products/${id}/release`, {
    method: "POST",
    headers: authHeaders(),
  });
  if (!res.ok) {
    const data = await res.json();
    alert(data.error || "Could not update item");
  }
  loadAll();
}

// open panel straight away if the admin is still logged in this session
if (token) showPanel();