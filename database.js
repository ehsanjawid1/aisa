const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class RiceWholesaleDB {
    constructor() {
        this.dbPath = path.join(__dirname, 'rice_wholesale.db');
        this.db = null;
    }

    // اتصال به دیتابیس
    connect() {
        return new Promise((resolve, reject) => {
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) {
                    reject(err);
                } else {
                    console.log('Connected to SQLite database');
                    resolve();
                }
            });
        });
    }

    // ایجاد جداول
    async createTables() {
        const queries = [
            // جدول محصولات
            `CREATE TABLE IF NOT EXISTS products (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                purchase_price REAL NOT NULL,
                sale_price REAL NOT NULL,
                description TEXT,
                min_stock INTEGER DEFAULT 2,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`,

            // جدول مشتریان
            `CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                bill_number TEXT UNIQUE NOT NULL,
                address TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`,

            // جدول خریدها
            `CREATE TABLE IF NOT EXISTS purchases (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id INTEGER NOT NULL,
                quantity_type TEXT CHECK(quantity_type IN ('buji', 'ton')) NOT NULL,
                quantity REAL NOT NULL,
                quantity_buji REAL NOT NULL,
                unit_price REAL NOT NULL,
                total_amount REAL NOT NULL,
                date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )`,

            // جدول فروشات
            `CREATE TABLE IF NOT EXISTS sales (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                quantity_type TEXT CHECK(quantity_type IN ('buji', 'ton')) NOT NULL,
                quantity REAL NOT NULL,
                quantity_buji REAL NOT NULL,
                unit_price REAL NOT NULL,
                currency TEXT CHECK(currency IN ('AFN', 'USD')) NOT NULL,
                total_amount REAL NOT NULL,
                payment_type TEXT CHECK(payment_type IN ('cash', 'installment')) NOT NULL,
                date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )`,

            // جدول پرداخت‌ها
            `CREATE TABLE IF NOT EXISTS payments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sale_id INTEGER NOT NULL,
                amount_afn REAL DEFAULT 0,
                amount_usd REAL DEFAULT 0,
                payment_type TEXT CHECK(payment_type IN ('cash', 'transfer', 'cheque')) NOT NULL,
                date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
            )`,

            // جدول موجودی
            `CREATE TABLE IF NOT EXISTS inventory (
                product_id INTEGER PRIMARY KEY,
                buji REAL DEFAULT 0,
                ton REAL DEFAULT 0,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )`,

            // جدول نرخ ارز
            `CREATE TABLE IF NOT EXISTS exchange_rates (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                rate REAL NOT NULL,
                date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(date)
            )`,

            // جدول کاربران
            `CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                fullname TEXT NOT NULL,
                password TEXT NOT NULL,
                role TEXT CHECK(role IN ('admin', 'user')) DEFAULT 'user',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`,

            // جدول تاریخچه
            `CREATE TABLE IF NOT EXISTS change_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                action TEXT NOT NULL,
                details TEXT,
                user TEXT NOT NULL,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                date DATE NOT NULL
            )`,

            // جدول بک‌آپ‌ها
            `CREATE TABLE IF NOT EXISTS backups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                data TEXT NOT NULL,
                date DATE NOT NULL,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`
        ];

        for (const query of queries) {
            await this.runQuery(query);
        }
    }

    // اجرای کوئری
    runQuery(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function(err) {
                if (err) {
                    reject(err);
                } else {
                    resolve({ lastID: this.lastID, changes: this.changes });
                }
            });
        });
    }

    // گرفتن داده‌ها
    getAll(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(rows);
                }
            });
        });
    }

    // گرفتن یک رکورد
    getOne(sql, params = []) {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(row);
                }
            });
        });
    }

    // بستن دیتابیس
    close() {
        return new Promise((resolve, reject) => {
            this.db.close((err) => {
                if (err) {
                    reject(err);
                } else {
                    console.log('Database connection closed');
                    resolve();
                }
            });
        });
    }

    // ایجاد داده‌های اولیه
    async seedInitialData() {
        try {
            // بررسی وجود کاربران
            const users = await this.getAll('SELECT * FROM users');
            if (users.length === 0) {
                await this.runQuery(
                    'INSERT INTO users (username, fullname, password, role) VALUES (?, ?, ?, ?)',
                    ['admin', 'مدیر سیستم', 'admin123', 'admin']
                );
                console.log('Default admin user created');
            }

            // بررسی وجود نرخ ارز
            const rates = await this.getAll('SELECT * FROM exchange_rates');
            if (rates.length === 0) {
                await this.runQuery(
                    'INSERT INTO exchange_rates (rate, date) VALUES (?, ?)',
                    [85.0, new Date().toISOString().split('T')[0]]
                );
                console.log('Default exchange rate created');
            }
        } catch (error) {
            console.error('Error seeding initial data:', error);
        }
    }
}

module.exports = RiceWholesaleDB;