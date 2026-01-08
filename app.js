const API_URL = 'https://fakestoreapi.com/products';

const CART_KEY = 'modern_dashboard_cart_v1';

const state = {
  products: [],
  filteredProducts: [],
  cart: {}, // { [id]: { product, qty } }
  activeCategory: 'all',
  searchTerm: ''
};

const productsContainer = document.querySelector('#products');
const categoryFiltersEl = document.querySelector('#category-filters');
const searchInput = document.querySelector('#search-input');
const cartContainer = document.querySelector('#cart-items');
const cartTotalEl = document.querySelector('#cart-total');
const clearCartBtn = document.querySelector('#clear-cart');

const summaryCountEl = document.querySelector('#summary-count');
const summaryCategoryEl = document.querySelector('#summary-category');
const summaryCartCountEl = document.querySelector('#summary-cart-count');

// ---- Fetch products ----

async function loadProducts() {
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error('Failed to fetch products');
    const data = await res.json();
    state.products = data;
    applyFilters();
    renderCategoryFilters();
  } catch (err) {
    console.error(err);
    productsContainer.innerHTML =
      '<p>Failed to load products. Please try again.</p>';
  }
}

// ---- Filters ----

function renderCategoryFilters() {
  const categories = [
    'all',
    ...new Set(state.products.map(p => p.category))
  ];
  categoryFiltersEl.innerHTML = categories
    .map(
      c => `
      <button
        class="filter-btn ${c === state.activeCategory ? 'active' : ''}"
        data-category="${c}"
      >
        ${c.charAt(0).toUpperCase() + c.slice(1)}
      </button>
    `
    )
    .join('');
}

function applyFilters() {
  const term = state.searchTerm.toLowerCase();
  state.filteredProducts = state.products.filter(p => {
    const inCategory =
      state.activeCategory === 'all' || p.category === state.activeCategory;
    const matchesTerm =
      !term ||
      p.title.toLowerCase().includes(term) ||
      p.category.toLowerCase().includes(term);
    return inCategory && matchesTerm;
  });

  renderProducts();
  updateSummary();
}

// ---- Products rendering ----

function renderProducts() {
  if (!state.filteredProducts.length) {
    productsContainer.innerHTML = '<p>No products found.</p>';
    return;
  }

  productsContainer.innerHTML = state.filteredProducts
    .map(
      p => `
    <article class="product-card" data-id="${p.id}">
      <div class="product-image-wrap">
        <img src="${p.image}" alt="${p.title}" />
      </div>
      <h3>${p.title}</h3>
      <div class="product-meta">
        <span>${p.category}</span>
        <strong>₹${p.price.toFixed(2)}</strong>
      </div>
      <div class="product-actions">
        <button class="add-to-cart">Add to cart</button>
      </div>
    </article>
  `
    )
    .join('');
}

// ---- Cart persistence ----

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      state.cart = parsed;
    }
  } catch (e) {
    console.error('Error reading cart from storage', e);
    state.cart = {};
  }
}

function saveCartToStorage() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
}

// ---- Cart operations ----

function addToCart(product) {
  const existing = state.cart[product.id];
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart[product.id] = { product, qty: 1 };
  }
  saveCartToStorage();
  renderCart();
}

function updateCartItem(id, qty) {
  if (qty <= 0) {
    delete state.cart[id];
  } else if (state.cart[id]) {
    state.cart[id].qty = qty;
  }
  saveCartToStorage();
  renderCart();
}

function clearCart() {
  state.cart = {};
  saveCartToStorage();
  renderCart();
}

// ---- Cart rendering ----

function renderCart() {
  const items = Object.values(state.cart);

  if (!items.length) {
    cartContainer.innerHTML = '<li>Your cart is empty.</li>';
    cartTotalEl.textContent = '₹0.00';
    updateSummary();
    return;
  }

  cartContainer.innerHTML = items
    .map(({ product, qty }) => {
      const lineTotal = product.price * qty;
      return `
      <li data-id="${product.id}">
        <span class="title">${product.title}</span>
        <input
          type="number"
          class="cart-qty"
          min="1"
          value="${qty}"
        />
        <span class="cart-line-total">₹${lineTotal.toFixed(2)}</span>
        <button class="remove-btn">×</button>
      </li>
    `;
    })
    .join('');

  const total = items.reduce(
    (sum, { product, qty }) => sum + product.price * qty,
    0
  );
  cartTotalEl.textContent = `₹${total.toFixed(2)}`;
  updateSummary();
}

// ---- Summary header ----

function updateSummary() {
  summaryCountEl.textContent = `${state.filteredProducts.length} products`;
  summaryCategoryEl.textContent = `Category: ${
    state.activeCategory === 'all'
      ? 'All'
      : state.activeCategory.charAt(0).toUpperCase() +
        state.activeCategory.slice(1)
  }`;

  const cartItemsCount = Object.values(state.cart).reduce(
    (sum, item) => sum + item.qty,
    0
  );
  summaryCartCountEl.textContent = `Cart: ${cartItemsCount} items`;
}

// ---- Event listeners ----

// Category clicks (delegated)
categoryFiltersEl.addEventListener('click', e => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  state.activeCategory = btn.dataset.category;
  renderCategoryFilters();
  applyFilters();
});

// Search
searchInput.addEventListener('input', e => {
  state.searchTerm = e.target.value;
  applyFilters();
});

// Add to cart (delegated)
productsContainer.addEventListener('click', e => {
  const btn = e.target.closest('.add-to-cart');
  if (!btn) return;
  const card = btn.closest('.product-card');
  const id = Number(card.dataset.id);
  const product = state.products.find(p => p.id === id);
  if (product) {
    addToCart(product);
  }
});

// Cart quantity / remove (delegated)
cartContainer.addEventListener('click', e => {
  const removeBtn = e.target.closest('.remove-btn');
  if (removeBtn) {
    const li = removeBtn.closest('li[data-id]');
    const id = li.dataset.id;
    updateCartItem(id, 0);
    return;
  }
});

cartContainer.addEventListener('change', e => {
  const input = e.target.closest('.cart-qty');
  if (!input) return;
  const li = input.closest('li[data-id]');
  const id = li.dataset.id;
  const qty = Number(input.value) || 0;
  updateCartItem(id, qty);
});

// Clear cart
clearCartBtn.addEventListener('click', () => {
  clearCart();
});

// ---- Init ----

document.addEventListener('DOMContentLoaded', async () => {
  loadCartFromStorage();
  renderCart();
  await loadProducts();
});
