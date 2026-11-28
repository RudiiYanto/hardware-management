const fs = require('fs');
const mysql = require('mysql2/promise');

async function importDb() {
    console.log('Connecting to MySQL at 10.0.2.212...');
    let conn;
    try {
        conn = await mysql.createConnection({
            host: '10.0.2.212',
            port: 3306,
            user: 'root',
            password: 'root',
            multipleStatements: true
        });

        console.log('Connected! Creating database "hardware" if not exists...');
        await conn.query('CREATE DATABASE IF NOT EXISTS hardware');
        await conn.query('USE hardware');

        console.log('Reading hardware_complete.sql...');
        const sql = fs.readFileSync('hardware_complete.sql', 'utf8');

        console.log('Importing data... this might take a few seconds...');
        await conn.query(sql);

        console.log('✅ DATABASE IMPORTED SUCCESSFULLY TO MYSQL!');
    } catch (e) {
        console.error('❌ ERROR IMPORTING:', e.message);
    } finally {
        if (conn) await conn.end();
    }
}

importDb();
