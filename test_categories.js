const mysql = require('mysql2/promise');

async function check() {
  const db = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'root',
    database: 'hardware'
  });
  
  const [rows] = await db.query("SELECT name, fields FROM categories WHERE name LIKE '%PC%' OR name LIKE '%Laptop%'");
  
  for (const row of rows) {
    console.log(row.name);
    try {
      const fields = typeof row.fields === 'string' ? JSON.parse(row.fields) : row.fields;
      console.log(fields.map(f => f.label));
    } catch (e) {}
  }
  
  await db.end();
}

check().catch(console.error);
