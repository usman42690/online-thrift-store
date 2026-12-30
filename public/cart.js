// Cart + checkout page. Cart = list of product ids in localStorage.
let products = [];

function getCart() {
  return JSON.parse(localStorage.getItem("cart") || "[]");
}
function setCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
  document.getElementById("cart-count").textContent = cart.length;
}
function formatPKR(n) {
  return "Rs " + Number(n).toLocaleString("en-PK");
}

function removeItem(id) {
  setCart(getCart().filter((pid) => pid !== id));
  render();
}

async function load() {
  document.getElementById("cart-count").textContent = getCart().length;
  const res = await fetch("/api/products");
  products = await res.json();
  render();
}

function render() {
  const cart = getCart();
  const box = document.getElementById("cart-items");
  const checkout = document.getElementById("checkout-section");

  // Only show items that still exist and are not sold
  const items = cart
    .map((id) => products.find((p) => p.id === id))
    .filter((p) => p && !p.sold);

  // Drop sold or deleted items from the cart
  const validIds = items.map((p) => p.id);
  if (validIds.length !== cart.length) {
    setCart(validIds);
    if (cart.length > validIds.length) {
      box.insertAdjacentHTML(
        "beforeend",
        '<p class="msg msg-err">Some items in your cart were sold to someone else and were removed.</p>'
      );
    }
  }

  if (items.length === 0) {
    box.innerHTML = '<p class="empty">Your cart is empty. <a href="/" style="color: var(--green);">Go shopping</a></p>';
    checkout.hidden = true;
    return;
  }

  const total = items.reduce((sum, p) => sum + p.price, 0);
  box.innerHTML =
    items
      .map(
        (p) => `
      <div style="display: flex; gap: 12px; align-items: center; background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 10px; margin-bottom: 10px;">
        <img src="${p.image_url}" alt="${p.name}" style="width: 70px; height: 70px; object-fit: cover; border-radius: 8px;" />
        <div style="flex: 1;">
          <strong>${p.name}</strong>
          <div class="price">${formatPKR(p.price)}</div>
          <div class="meta">Size: ${p.size || "N/A"} &middot; ${p.condition}</div>
        </div>
        <button class="btn btn-danger" onclick="removeItem(${p.id})">Remove</button>
      </div>`
      )
      .join("") + `<h2 style="margin: 16px 0;">Total: ${formatPKR(total)}</h2>`;

  checkout.hidden = false;
}

document.getElementById("checkout-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const order = {
    product_id: getCart()[0], // one-of-a-kind items: order one at a time
    name: document.getElementById("name").value,
    phone: document.getElementById("phone").value,
    address: document.getElementById("address").value,
  };
  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    // remove only the item that was ordered (each item is one of a kind)
    setCart(getCart().filter((pid) => pid !== order.product_id));
    document.getElementById("result").innerHTML =
      `<div class="msg msg-ok"><h2>Order placed!</h2>
       <p>Order #${data.order_id} — we will call you on ${order.phone} to confirm delivery.</p>
       <a href="/" class="btn" style="margin-top: 10px;">Continue shopping</a></div>`;
    render();
  } catch (err) {
    document.getElementById("result").innerHTML =
      `<p class="msg msg-err">${err.message}</p>`;
    render();
  }
});

load();
