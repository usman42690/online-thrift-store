// Product detail page: /product/123 -> load product 123
const box = document.getElementById("product");
const id = window.location.pathname.split("/").pop();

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

function showMsg(text, ok) {
  box.insertAdjacentHTML(
    "beforeend",
    `<p class="msg ${ok ? "msg-ok" : "msg-err"}">${text}</p>`
  );
}

async function load() {
  try {
    const res = await fetch("/api/products/" + id);
    if (!res.ok) throw new Error();
    const p = await res.json();

    document.title = p.name + " - Second Chance Thrift";
    box.innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start;">
        <img src="${p.image_url}" alt="${p.name}" style="width: 100%; border-radius: 10px;" />
        <div>
          <h1>${p.name}</h1>
          <div class="price" style="font-size: 1.5rem; margin: 8px 0;">${formatPKR(p.price)}</div>
          <p style="margin-bottom: 8px;">
            <span class="badge badge-condition">${p.condition}</span>
            <span class="badge">Size: ${p.size || "N/A"}</span>
            <span class="badge">${p.category}</span>
            ${p.sold ? '<span class="badge badge-sold">Sold</span>' : '<span class="badge">Available</span>'}
          </p>
          <p style="margin-bottom: 16px;">${p.description}</p>
          <button id="add-btn" class="btn" ${p.sold ? "disabled" : ""}>
            ${p.sold ? "Sold out" : "Add to cart"}
          </button>
          <p style="color: var(--grey); font-size: 0.85rem; margin-top: 10px;">
            Cash on Delivery only. One piece available.
          </p>
        </div>
      </div>`;

    document.getElementById("cart-count").textContent = getCart().length;

    if (!p.sold) {
      document.getElementById("add-btn").addEventListener("click", () => {
        const cart = getCart();
        if (!cart.includes(p.id)) {
          cart.push(p.id);
          setCart(cart);
        }
        window.location.href = "/cart.html";
      });
    }
  } catch {
    box.innerHTML = '<p class="msg msg-err">Product not found.</p>';
  }
}

load();
