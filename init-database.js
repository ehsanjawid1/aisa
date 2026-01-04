const RiceWholesaleDB = require('./database');

async function initializeDatabase() {
    const db = new RiceWholesaleDB();
    
    try {
        // اتصال به دیتابیس
        await db.connect();
        console.log('Connected to database');
        
        // ایجاد جداول
        await db.createTables();
        console.log('Tables created successfully');
        
        // ایجاد داده‌های اولیه
        await db.seedInitialData();
        console.log('Initial data seeded successfully');
        
        // نمایش اطلاعات
        console.log('\n=== Database Information ===');
        console.log('Database file: rice_wholesale.db');
        console.log('Default admin user: admin / admin123');
        console.log('Default exchange rate: 85 AFN');
        console.log('===========================\n');
        
        console.log('Database initialized successfully!');
        
    } catch (error) {
        console.error('Error initializing database:', error);
    } finally {
        // بستن دیتابیس
        await db.close();
    }
}

initializeDatabase();