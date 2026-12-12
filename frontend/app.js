const API_URL = `${window.location.origin}/api`;
let currentCategory = 'all';
let productsCache = [];
let cart = JSON.parse(localStorage.getItem('pc_store_cart') || '[]');

function saveCart() {
  localStorage.setItem('pc_store_cart', JSON.stringify(cart));
  renderCart();
}

function toggleCart(open) {
  document.getElementById('cartDrawer').classList.toggle('open', open);
  renderCart();
}

async function loadCategories() {
  try {
    const res = await fetch(`${API_URL}/categories`);
    const cats = await res.json();
    const bar = document.getElementById('categoriesBar');
    bar.innerHTML = '<button class="cat-btn active" onclick="selectCategory(\'all\', this)">الكل</button>';

    cats.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'cat-btn';
      btn.textContent = c.Name;
      btn.onclick = () => selectCategory(c.CategoryId, btn);
      bar.appendChild(btn);
    });
  } catch (e) {
    console.error(e);
  }
}

function selectCategory(catId, btnEl) {
  currentCategory = catId;
  document.querySelectorAll('.cat-btn').forEach((b) => b.classList.remove('active'));
  btnEl.classList.add('active');
  loadProducts();
}

async function loadProducts() {
  const search = document.getElementById('searchInput').value.trim();
  const params = new URLSearchParams();
  if (currentCategory !== 'all') params.set('categoryId', currentCategory);
  if (search) params.set('search', search);

  try {
    const res = await fetch(`${API_URL}/products?${params.toString()}`);
    productsCache = await res.json();
    renderProducts();
  } catch (e) {
    document.getElementById('productsGrid').innerHTML = '<p>تعذر تحميل المنتجات؛ تأكد من تشغيل السيرفر.</p>';
  }
}

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  if (!productsCache.length) {
    grid.innerHTML = '<p>لا توجد منتجات مطابقة.</p>';
    return;
  }

  grid.innerHTML = productsCache
    .map(
      (p) => `
      <div class="card">
        <img src="${p.ImageUrl || 'https://placehold.co/300x200/1e293b/38bdf8?text=PC+Part'}" alt="${p.Name}" />
        <div class="card-body">
          <span class="badge">${p.CategoryName} • ${p.Brand}</span>
          <div class="card-title">${p.Name}</div>
          <div class="specs">${p.Specs || ''}</div>
          <div class="price-stock">
            <span class="price">${Number(p.Price).toLocaleString()} ج.م</span>
          </div>
        </div>
        <button class="add-btn" ${p.Stock <= 0 ? 'disabled' : ''} onclick="addToCart(${p.ProductId})">
          ${p.Stock > 0 ? 'أضف إلى السلة' : 'نفدت الكمية'}
        </button>
      </div>
    `
    )
    .join('');
}

function addToCart(productId) {
  const prod = productsCache.find((p) => p.ProductId === productId);
  if (!prod || prod.Stock <= 0) return;

  const existing = cart.find((item) => item.productId === productId);
  if (existing) {
    if (existing.quantity >= prod.Stock) {
      alert('وصلت للحد الأقصى المتاح في المخزون');
      return;
    }
    existing.quantity += 1;
  } else {
    cart.push({
      productId: prod.ProductId,
      name: prod.Name,
      price: Number(prod.Price),
      stock: prod.Stock,
      quantity: 1
    });
  }
  saveCart();
  toggleCart(true);
}

function changeQty(productId, delta) {
  const idx = cart.findIndex((i) => i.productId === productId);
  if (idx === -1) return;
  const newQty = cart[idx].quantity + delta;
  if (newQty <= 0) {
    cart.splice(idx, 1);
  } else if (newQty <= cart[idx].stock) {
    cart[idx].quantity = newQty;
  } else {
    alert('الكمية المطلوبة أكبر من المتاح');
  }
  saveCart();
}

function removeItem(productId) {
  cart = cart.filter((i) => i.productId !== productId);
  saveCart();
}

function renderCart() {
  const totalQty = cart.reduce((sum, i) => sum + i.quantity, 0);
  document.getElementById('cartCount').textContent = totalQty;

  const container = document.getElementById('cartItems');
  if (!cart.length) {
    container.innerHTML = '<p style="color:#94a3b8; font-size:0.9rem;">السلة فارغة حالياً.</p>';
    document.getElementById('cartTotal').textContent = '0';
    return;
  }

  container.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item">
        <div>
          <div style="font-weight:600; font-size:0.92rem;">${item.name}</div>
          <div style="font-size:0.82rem; color:#94a3b8;">${(item.price * item.quantity).toLocaleString()} ج.م</div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <div class="qty-controls">
            <button onclick="changeQty(${item.productId}, -1)">-</button>
            <span>${item.quantity}</span>
            <button onclick="changeQty(${item.productId}, 1)">+</button>
          </div>
          <button class="remove-btn" onclick="removeItem(${item.productId})">حذف</button>
        </div>
      </div>
    `
    )
    .join('');

  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  document.getElementById('cartTotal').textContent = total.toLocaleString();
}

async function submitOrder(e) {
  e.preventDefault();
  const feedback = document.getElementById('orderFeedback');
  feedback.innerHTML = '';

  if (!cart.length) {
    feedback.innerHTML = '<div class="msg error">أضف منتجاً واحداً على الأقل.</div>';
    return;
  }

  const payload = {
    customer_name: document.getElementById('customerName').value,
    phone: document.getElementById('customerPhone').value,
    address: document.getElementById('customerAddress').value,
    items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity }))
  };

  try {
    const res = await fetch(`${API_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      feedback.innerHTML = `<div class="msg error">${data.message || 'حدث خطأ'}</div>`;
      return;
    }

    feedback.innerHTML = `
      <div class="msg success">
        ✅ ${data.message}<br/>
        رقم الطلب: <strong>#${data.order.orderId}</strong><br/>
        الإجمالي: <strong>${Number(data.order.totalPrice).toLocaleString()} ج.م</strong>
      </div>
    `;
    cart = [];
    saveCart();
    document.getElementById('orderForm').reset();
    loadProducts();
  } catch (err) {
    feedback.innerHTML = '<div class="msg error">تعذر الاتصال بالسيرفر</div>';
  }
}

loadCategories();
loadProducts();
renderCart();
