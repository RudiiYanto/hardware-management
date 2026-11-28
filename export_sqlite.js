const path = require('path');
const fs = require('fs');

// Use relative path since we run from the project root
const Database = require('./node_modules/better-sqlite3');
const db = new Database('./hardware.db', { readonly: true });

function esc(val) {
    if (val === null || val === undefined) return 'NULL';
    if (typeof val === 'number') return String(val);
    const s = String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r');
    return "'" + s + "'";
}

function genInserts(table, rows) {
    if (!rows || rows.length === 0) return '-- No data in ' + table + '\n';
    let sql = '-- Data for ' + table + ' (' + rows.length + ' rows)\n';
    for (const row of rows) {
        const cols = Object.keys(row).map(k => '`' + k + '`').join(', ');
        const vals = Object.values(row).map(v => esc(v)).join(', ');
        sql += 'INSERT INTO `' + table + '` (' + cols + ') VALUES (' + vals + ');\n';
    }
    return sql + '\n';
}

let output = '-- ============================================================\n';
output += '-- Hardware Management - DATA EXPORT from SQLite\n';
output += '-- ============================================================\n\n';
output += 'SET FOREIGN_KEY_CHECKS = 0;\n';
output += 'SET NAMES utf8mb4;\n\n';

const tables = ['categories', 'hardware_items', 'departments', 'maintenance_schedules',
                'equipment_requests', 'activity_logs', 'notifications', 'ribbons', 'ribbon_consumption'];

for (const t of tables) {
    try {
        const rows = db.prepare('SELECT * FROM ' + t).all();
        output += genInserts(t, rows);
        console.log(t + ': ' + rows.length + ' rows');
    } catch (e) {
        output += '-- Error reading ' + t + ': ' + e.message + '\n\n';
        console.log(t + ': ERROR - ' + e.message);
    }
}

output += 'SET FOREIGN_KEY_CHECKS = 1;\n';

fs.writeFileSync('./hardware_data.sql', output, 'utf8');
console.log('\nDONE! File saved: hardware_data.sql');
db.close();
