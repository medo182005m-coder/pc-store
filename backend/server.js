const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'SQLite (store.db)' });
});

app.get('/api/categories', (req, res) => {
  const categories = db.prepare('SELECT * FROM Categories ORDER BY CategoryId ASC').all();
  res.json(categories);
});

app.get('/api/products', (req, res) => {
  const { categoryId, search } = req.query;
  let query = `
    SELECT p.*, c.Name AS CategoryName
    FROM Products p
    JOIN Categories c ON p.CategoryId = c.CategoryId
    WHERE 1=1
  `;
  const params = [];

  if (categoryId && categoryId !== 'all') {
    query += ' AND p.CategoryId = ?';
    params.push(Number(categoryId));
  }

  if (search && search.trim() !== '') {
    query += ' AND (p.Name LIKE ? OR p.Brand LIKE ? OR p.Specs LIKE ?)';
    const term = `%${search.trim()}%`;
    params.push(term, term, term);
  }

  query += ' ORDER BY p.ProductId ASC';
  const products = db.prepare(query).all(...params);
  res.json(products);
});

app.post('/api/products', (req, res) => {
  const { categoryId, name, brand, price, stock, specs, imageUrl } = req.body;

  if (!categoryId || !name || !brand || price === undefined || stock === undefined) {
    return res.status(400).json({ message: 'يرجى إدخال القسم والاسم والماركة والسعر والكمية' });
  }

  const parsedPrice = Number(price);
  const parsedStock = Number(stock);

  if (Number.isNaN(parsedPrice) || parsedPrice < 0 || Number.isNaN(parsedStock) || parsedStock < 0) {
    return res.status(400).json({ message: 'السعر والكمية يجب أن يكونا أرقاما صحيحة غير سالبة' });
  }

  const cat = db.prepare('SELECT CategoryId FROM Categories WHERE CategoryId = ?').get(Number(categoryId));
  if (!cat) {
    return res.status(400).json({ message: 'القسم المختار غير موجود' });
  }

  const safeName = String(name).trim();
  const safeBrand = String(brand).trim();
  const safeSpecs = specs ? String(specs).trim() : '';
  const safeImage =
    imageUrl && String(imageUrl).trim()
      ? String(imageUrl).trim()
      : `https://placehold.co/300x200/1e293b/38bdf8?text=${encodeURIComponent(safeName.slice(0, 18))}`;

  const result = db.prepare(`
    INSERT INTO Products (CategoryId, Name, Brand, Price, Stock, Specs, ImageUrl)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(Number(categoryId), safeName, safeBrand, parsedPrice, Math.floor(parsedStock), safeSpecs, safeImage);

  const created = db.prepare(`
    SELECT p.*, c.Name AS CategoryName
    FROM Products p
    JOIN Categories c ON p.CategoryId = c.CategoryId
    WHERE p.ProductId = ?
  `).get(result.lastInsertRowid);

  res.status(201).json({
    message: 'تم إضافة المنتج بنجاح',
    product: created
  });
});

app.post('/api/orders', (req, res) => {
  const { customer_name, phone, address, items } = req.body;

  if (!customer_name || !phone || !address || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'يرجى إدخال الاسم والهاتف والعنوان وإضافة منتجات للسلة' });
  }

  const createOrderTransaction = db.transaction(() => {
    let totalPrice = 0;
    const verifiedItems = [];

    for (const item of items) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error('كمية غير صالحة');
      }

      const product = db.prepare('SELECT * FROM Products WHERE ProductId = ?').get(Number(item.productId));
      if (!product) throw new Error('أحد المنتجات غير موجود');
      if (product.Stock < qty) {
        throw new Error(`الكمية المتاحة من "${product.Name}" هي ${product.Stock} فقط`);
      }

      totalPrice += product.Price * qty;
      verifiedItems.push({
        productId: product.ProductId,
        name: product.Name,
        quantity: qty,
        unitPrice: product.Price
      });
    }

    const orderResult = db.prepare(`
      INSERT INTO Orders (CustomerName, Phone, Address, TotalPrice)
      VALUES (?, ?, ?, ?)
    `).run(String(customer_name).trim(), String(phone).trim(), String(address).trim(), totalPrice);

    const orderId = orderResult.lastInsertRowid;

    const insertItem = db.prepare(`
      INSERT INTO OrderItems (OrderId, ProductId, Quantity, UnitPrice)
      VALUES (?, ?, ?, ?)
    `);
    const updateStock = db.prepare(`
      UPDATE Products SET Stock = Stock - ? WHERE ProductId = ?
    `);

    for (const vItem of verifiedItems) {
      insertItem.run(orderId, vItem.productId, vItem.quantity, vItem.unitPrice);
      updateStock.run(vItem.quantity, vItem.productId);
    }

    return { orderId, totalPrice, items: verifiedItems };
  });

  try {
    const orderData = createOrderTransaction();
    res.status(201).json({
      message: 'تم تأكيد الطلب وخصم الكمية من المخزون بنجاح',
      order: orderData
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.get('/api/orders', (req, res) => {
  const orders = db.prepare('SELECT * FROM Orders ORDER BY OrderId DESC').all();
  res.json(orders);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
