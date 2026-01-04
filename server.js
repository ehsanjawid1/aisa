const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const RiceWholesaleDB = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// راه‌اندازی دیتابیس
const db = new RiceWholesaleDB();

// Connect to database
db.connect().then(async () => {
    await db.createTables();
    await db.seedInitialData();
    console.log('Database initialized successfully');
}).catch(err => {
    console.error('Database connection error:', err);
});

// API Routes

// Test route
app.get('/', (req, res) => {
    res.json({ message: 'Rice Wholesale Management System API' });
});

// Products endpoints
app.get('/api/products', async (req, res) => {
    try {
        const products = await db.getAll('SELECT * FROM products ORDER BY name');
        res.json(products);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/products', async (req, res) => {
    try {
        const { name, purchase_price, sale_price, description, min_stock } = req.body;
        const result = await db.runQuery(
            'INSERT INTO products (name, purchase_price, sale_price, description, min_stock) VALUES (?, ?, ?, ?, ?)',
            [name, purchase_price, sale_price, description, min_stock || 2]
        );
        
        // Create inventory entry
        await db.runQuery(
            'INSERT INTO inventory (product_id, buji, ton) VALUES (?, 0, 0)',
            [result.lastID]
        );
        
        res.json({ id: result.lastID, message: 'Product created successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.put('/api/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, purchase_price, sale_price, description, min_stock } = req.body;
        
        await db.runQuery(
            'UPDATE products SET name = ?, purchase_price = ?, sale_price = ?, description = ?, min_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [name, purchase_price, sale_price, description, min_stock || 2, id]
        );
        
        res.json({ message: 'Product updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await db.runQuery('DELETE FROM products WHERE id = ?', [id]);
        res.json({ message: 'Product deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Customers endpoints
app.get('/api/customers', async (req, res) => {
    try {
        const customers = await db.getAll('SELECT * FROM customers ORDER BY name');
        res.json(customers);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/customers', async (req, res) => {
    try {
        const { name, phone, bill_number, address } = req.body;
        const result = await db.runQuery(
            'INSERT INTO customers (name, phone, bill_number, address) VALUES (?, ?, ?, ?)',
            [name, phone, bill_number, address]
        );
        res.json({ id: result.lastID, message: 'Customer created successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Sales endpoints
app.get('/api/sales', async (req, res) => {
    try {
        const sales = await db.getAll(`
            SELECT s.*, c.name as customer_name, p.name as product_name 
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            LEFT JOIN products p ON s.product_id = p.id
            ORDER BY s.date DESC
        `);
        res.json(sales);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/sales', async (req, res) => {
    try {
        const { customer_id, product_id, quantity_type, quantity, unit_price, currency, total_amount, payment_type, date } = req.body;
        
        // Convert quantity to buji
        const quantity_buji = quantity_type === 'buji' ? quantity : quantity * 41.6666667;
        
        const result = await db.runQuery(
            'INSERT INTO sales (customer_id, product_id, quantity_type, quantity, quantity_buji, unit_price, currency, total_amount, payment_type, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [customer_id, product_id, quantity_type, quantity, quantity_buji, unit_price, currency, total_amount, payment_type, date]
        );
        
        res.json({ id: result.lastID, message: 'Sale created successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Payments endpoints
app.get('/api/payments', async (req, res) => {
    try {
        const payments = await db.getAll(`
            SELECT p.*, c.name as customer_name, s.id as sale_id
            FROM payments p
            LEFT JOIN sales s ON p.sale_id = s.id
            LEFT JOIN customers c ON s.customer_id = c.id
            ORDER BY p.date DESC
        `);
        res.json(payments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/payments', async (req, res) => {
    try {
        const { sale_id, amount_afn, amount_usd, payment_type, date } = req.body;
        const result = await db.runQuery(
            'INSERT INTO payments (sale_id, amount_afn, amount_usd, payment_type, date) VALUES (?, ?, ?, ?, ?)',
            [sale_id, amount_afn || 0, amount_usd || 0, payment_type, date]
        );
        res.json({ id: result.lastID, message: 'Payment created successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Inventory endpoints
app.get('/api/inventory', async (req, res) => {
    try {
        const inventory = await db.getAll(`
            SELECT i.*, p.name as product_name, p.purchase_price, p.sale_price
            FROM inventory i
            LEFT JOIN products p ON i.product_id = p.id
            ORDER BY p.name
        `);
        res.json(inventory);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Exchange rates endpoints
app.get('/api/exchange-rates/latest', async (req, res) => {
    try {
        const rate = await db.getOne('SELECT * FROM exchange_rates ORDER BY date DESC LIMIT 1');
        res.json(rate);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/exchange-rates', async (req, res) => {
    try {
        const { rate, date } = req.body;
        const result = await db.runQuery(
            'INSERT INTO exchange_rates (rate, date) VALUES (?, ?)',
            [rate, date]
        );
        res.json({ id: result.lastID, message: 'Exchange rate saved successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Dashboard statistics
app.get('/api/dashboard/stats', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        
        // Today's sales
        const todaySales = await db.getOne(`
            SELECT 
                SUM(CASE WHEN currency = 'AFN' THEN total_amount ELSE 0 END) as sales_afn,
                SUM(CASE WHEN currency = 'USD' THEN total_amount ELSE 0 END) as sales_usd
            FROM sales 
            WHERE date = ?
        `, [today]);
        
        // Month sales
        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();
        const monthSales = await db.getOne(`
            SELECT 
                SUM(CASE WHEN currency = 'AFN' THEN total_amount ELSE 0 END) as sales_afn,
                SUM(CASE WHEN currency = 'USD' THEN total_amount ELSE 0 END) as sales_usd
            FROM sales 
            WHERE strftime('%m', date) = ? AND strftime('%Y', date) = ?
        `, [currentMonth.toString().padStart(2, '0'), currentYear]);
        
        // Total inventory
        const inventory = await db.getOne('SELECT SUM(buji) as total_buji, SUM(ton) as total_ton FROM inventory');
        
        // Total debt
        const debt = await db.getOne(`
            SELECT SUM(s.total_amount - COALESCE(SUM(p.amount_afn + p.amount_usd * er.rate), 0)) as total_debt
            FROM sales s
            LEFT JOIN payments p ON s.id = p.sale_id
            LEFT JOIN exchange_rates er ON er.date = (SELECT MAX(date) FROM exchange_rates WHERE date <= p.date)
            WHERE s.payment_type = 'installment'
            GROUP BY s.id
        `);
        
        res.json({
            today_sales: todaySales || { sales_afn: 0, sales_usd: 0 },
            month_sales: monthSales || { sales_afn: 0, sales_usd: 0 },
            inventory: inventory || { total_buji: 0, total_ton: 0 },
            total_debt: debt?.total_debt || 0
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// گزارشات
app.get('/api/reports/sales', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let query = `
            SELECT s.*, c.name as customer_name, p.name as product_name
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            LEFT JOIN products p ON s.product_id = p.id
        `;
        
        const params = [];
        if (startDate && endDate) {
            query += ' WHERE s.date BETWEEN ? AND ?';
            params.push(startDate, endDate);
        }
        
        query += ' ORDER BY s.date DESC';
        const sales = await db.getAll(query, params);
        res.json(sales);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// راه‌اندازی سرور
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`API URL: http://localhost:${PORT}`);
    console.log(`Dashboard: http://localhost:${PORT}/api/dashboard/stats`);
});