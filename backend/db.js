const Database = require('better-sqlite3');
const path = require('path');

// إنشاء أو فتح ملف قاعدة البيانات store.db داخل مجلد backend
const db = new Database(path.join(__dirname, 'store.db'));
db.pragma('foreign_keys = ON');

// إنشاء الجداول الأربعة
db.exec(`
  CREATE TABLE IF NOT EXISTS Categories (
    CategoryId INTEGER PRIMARY KEY AUTOINCREMENT,
    Name TEXT NOT NULL,
    Description TEXT
  );

  CREATE TABLE IF NOT EXISTS Products (
    ProductId INTEGER PRIMARY KEY AUTOINCREMENT,
    CategoryId INTEGER NOT NULL,
    Name TEXT NOT NULL,
    Brand TEXT NOT NULL,
    Price REAL NOT NULL,
    Stock INTEGER NOT NULL DEFAULT 0,
    Specs TEXT,
    ImageUrl TEXT,
    FOREIGN KEY (CategoryId) REFERENCES Categories(CategoryId)
  );

  CREATE TABLE IF NOT EXISTS Orders (
    OrderId INTEGER PRIMARY KEY AUTOINCREMENT,
    CustomerName TEXT NOT NULL,
    Phone TEXT NOT NULL,
    Address TEXT NOT NULL,
    TotalPrice REAL NOT NULL,
    Status TEXT DEFAULT 'Pending',
    CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS OrderItems (
    OrderItemId INTEGER PRIMARY KEY AUTOINCREMENT,
    OrderId INTEGER NOT NULL,
    ProductId INTEGER NOT NULL,
    Quantity INTEGER NOT NULL,
    UnitPrice REAL NOT NULL,
    FOREIGN KEY (OrderId) REFERENCES Orders(OrderId),
    FOREIGN KEY (ProductId) REFERENCES Products(ProductId)
  );
`);

// إضافة بيانات مبدئية أول مرة فقط إذا كان جدول الأقسام فارغاً
const categoryCount = db.prepare('SELECT COUNT(*) AS count FROM Categories').get().count;

if (categoryCount === 0) {
  const insertCategory = db.prepare('INSERT INTO Categories (Name, Description) VALUES (?, ?)');
  insertCategory.run('Processors (CPU)', 'معالجات إنتل ورايزن');
  insertCategory.run('Graphics Cards (GPU)', 'كروت شاشة');
  insertCategory.run('RAM & Memory', 'ذاكرة عشوائية');
  insertCategory.run('Storage (SSD)', 'وحدات تخزين');

  const insertProduct = db.prepare(`
    INSERT INTO Products (CategoryId, Name, Brand, Price, Stock, Specs, ImageUrl)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertProduct.run(1, 'Intel Core i7-14700K', 'Intel', 18500, 10, '20 Cores, up to 5.6 GHz', 'https://placehold.co/300x200/1e293b/38bdf8?text=i7-14700K');
  insertProduct.run(1, 'AMD Ryzen 7 7800X3D', 'AMD', 19200, 8, '8 Cores, 16 Threads, 96MB L3', 'https://placehold.co/300x200/1e293b/f97316?text=Ryzen+7800X3D');
  insertProduct.run(2, 'NVIDIA RTX 4070 Super', 'ASUS', 32000, 5, '12GB GDDR6X, Dual Fan', 'https://placehold.co/300x200/1e293b/22c55e?text=RTX+4070+Super');
  insertProduct.run(3, 'Corsair Vengeance 32GB', 'Corsair', 5800, 15, 'DDR5 6000MHz RGB', 'https://placehold.co/300x200/1e293b/eab308?text=32GB+DDR5');
  insertProduct.run(4, 'Samsung 990 PRO 1TB', 'Samsung', 4900, 20, 'NVMe M.2 PCIe 4.0', 'https://placehold.co/300x200/1e293b/a855f7?text=990+PRO+1TB');
}

module.exports = db;