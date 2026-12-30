// Shop page: load products, show filters, keep cart in localStorage
const grid = document.getElementById("grid");
const emptyMsg = document.getElementById("empty");
const qInput = document.getElementById("q");
const selects = {
  category: document.getElementById("category"),
  size: document.getElementById("size"),
  condition: document.getElementById("condition"),
};
let allProducts = [];

// --- cart helpers (shared idea with cart page) ---
function getCart() {
  return JSON.parse(localStorage.getItem("cart") || "[]");
}
function setCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
  document.getElementById("cart-count").textContent = cart.length;
}

function showCartCount() {
  document.getElementById("cart-count").textContent = getCart().length;
}

function formatPKR(n) {
  return "Rs " + Number(n).toLocaleString("en-PK");
}

function cardHTML(p) {
  const soldBadge = p.sold ? '<span class="badge badge-sold">Sold</span>' : "";
  return `
    <a class="card-link" href="/product/${p.id}">
      <div class="card">
        <img src="${p.image_url}" alt="${p.name}" loading="lazy" />
        <div class="card-body">
          <h3>${p.name}</h3>
          <div class="price">${formatPKR(p.price)}</div>
          <div class="meta">
            ${soldBadge}
            <span class="badge badge-condition">${p.condition}</span>
            <span class="badge">Size: ${p.size || "N/A"}</span>
          </div>
        </div>
      </div>
    </a>`;
}

// Fill the filter dropdowns with values that actually exist
function buildFilters() {
  const values = { category: new Set(), size: new Set(), condition: new Set() };
  for (const p of allProducts) {
    values.category.add(p.category);
    if (p.size) values.size.add(p.size);
    values.condition.add(p.condition);
  }
  for (const key of Object.keys(values)) {
    const select = selects[key];
    const current = select.value;
    select.innerHTML =
      `<option value="">All ${key === "category" ? "categories" : key + "s"}</option>` +
      [...values[key]].sort().map((v) => `<option>${v}</option>`).join("");
    select.value = current; // keep user's choice after refresh
  }
}

function render() {
  const q = qInput.value.toLowerCase();
  const filtered = allProducts.filter((p) => {
    const matchQ = !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    const matchCat = !selects.category.value || p.category === selects.category.value;
    const matchSize = !selects.size.value || p.size === selects.size.value;
    const matchCond = !selects.condition.value || p.condition === selects.condition.value;
    return matchQ && matchCat && matchSize && matchCond;
  });
  grid.innerHTML = filtered.map(cardHTML).join("");
  emptyMsg.hidden = filtered.length > 0;
}

async function load() {
  try {
    const res = await fetch("/api/products");
    allProducts = await res.json();
    buildFilters();
    render();
  } catch {
    grid.innerHTML = '<p class="msg msg-err">Could not load products. Please refresh.</p>';
  }
}

qInput.addEventListener("input", render);
for (const select of Object.values(selects)) select.addEventListener("change", render);

showCartCount();
load();
