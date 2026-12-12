const API_URL = `${window.location.origin}/api`;
const ADMIN_PASS = 'admin123';

function checkAuth() {
  const isAuth = sessionStorage.getItem('pc_store_admin_auth') === '1';
  document.getElementById('loginScreen').classList.toggle('hidden', isAuth);
  document.getElementById('adminPanel').classList.toggle('hidden', !isAuth);
  document.getElementById('logoutBtn').classList.toggle('hidden', !isAuth);

  if (isAuth) {
    loadAdminCategories();
    loadAdminOrders();
    loadAdminProducts();
  }
}

function loginAdmin(e) {
  e.preventDefault();
  const pass = document.getElementById('adminPassword').value;
  const feedback = document.getElementById('loginFeedback');

  if (pass === ADMIN_PASS) {
    sessionStorage.setItem('pc_store_admin_auth', '1');
    feedback.innerHTML = '';
    document.getElementById('adminPassword').value = '';
    checkAuth();
  } else {
    feedback.innerHTML = '<div class="msg error">كلمة السر غير صحيحة</div>';
  }
}

function logout() {
  sessionStorage.removeItem('pc_store_admin_auth');
  checkAuth();
}

async function loadAdminCategories() {
  try {
    const res = await fetch(`${API_URL}/categories`);
    const cats = await res.json();
    const select = document.getElementById('prodCategory');
    select.innerHTML = cats
      .map((c) => `<option value="${c.CategoryId}">${c.Name}</option>`)
      .join('');
  } catch (err) {
    console.error(err);
  }
}

async function addProductAdmin(e) {
  e.preventDefault();
  const feedback = document.getElementById('addProductFeedback');
  feedback.innerHTML = '';

  const payload = {
    categoryId: document.getElementById('prodCategory').value,
    brand: document.getElementById('prodBrand').value,
    name: document.getElementById('prodName').value,
    price: document.getElementById('prodPrice').value,
    stock: document.getElementById('prodStock').value,
    specs: document.getElementById('prodSpecs').value
  };

  try {
    const res = await fetch(`${API_URL}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      feedback.innerHTML = `<div class="msg error">${data.message}</div>`;
      return;
    }

    feedback.innerHTML = `<div class="msg success">✅ ${data.message}</div>`;
    document.getElementById('addProductForm').reset();
    loadAdminProducts();
  } catch (err) {
    feedback.innerHTML = '<div class="msg error">تعذر الاتصال بالسيرفر</div>';
  }
}

async function loadAdminOrders() {
  const container = document.getElementById('adminOrdersList');
  try {
    const res = await fetch(`${API_URL}/orders`);
    const orders = await res.json();
    if (!orders.length) {
      container.innerHTML = '<p style="color:#94a3b8;">لا توجد طلبات مسجلة بعد.</p>';
      return;
    }
    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>رقم الطلب</th>
            <th>العميل</th>
            <th>الهاتف</th>
            <th>العنوان</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          ${orders
            .map(
              (o) => `
            <tr>
              <td>#${o.OrderId}</td>
              <td>${o.CustomerName}</td>
              <td>${o.Phone}</td>
              <td>${o.Address}</td>
              <td style="color:#4ade80; font-weight:700;">${Number(o.TotalPrice).toLocaleString()} ج.م</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    container.innerHTML = '<p>تعذر تحميل الطلبات.</p>';
  }
}

async function loadAdminProducts() {
  const container = document.getElementById('adminProductsList');
  try {
    const res = await fetch(`${API_URL}/products`);
    const products = await res.json();
    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>المنتج</th>
            <th>القسم</th>
            <th>الماركة</th>
            <th>السعر</th>
            <th>المخزون المتاح</th>
          </tr>
        </thead>
        <tbody>
          ${products
            .map(
              (p) => `
            <tr>
              <td>${p.Name}</td>
              <td>${p.CategoryName}</td>
              <td>${p.Brand}</td>
              <td>${Number(p.Price).toLocaleString()} ج.م</td>
              <td><strong>${p.Stock}</strong></td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    container.innerHTML = '<p>تعذر تحميل المنتجات.</p>';
  }
}

checkAuth();
