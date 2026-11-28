/**
 * Export SQLite -> MySQL using sql.js (pure JS, no native build needed)
 * Run: node export_to_mysql.js
 */
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

async function main() {
    console.log('Loading sql.js...');
    const SQL = await initSqlJs();
    
    const dbBuffer = fs.readFileSync('./hardware.db');
    const db = new SQL.Database(dbBuffer);
    console.log('OK: hardware.db opened (' + (dbBuffer.length / 1024).toFixed(1) + ' KB)');

    function esc(val) {
        if (val === null || val === undefined) return 'NULL';
        if (typeof val === 'number') return String(val);
        const s = String(val)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\n/g, '\\n')
            .replace(/\r/g, '\\r')
            .replace(/\x00/g, '');
        return "'" + s + "'";
    }

    // ===================== STRUCTURE =====================
    let sql = `-- ============================================================
-- Hardware Management - COMPLETE MySQL Migration
-- Structure + Data from SQLite
-- Generated: ${new Date().toISOString()}
-- ============================================================

USE \`hardware\`;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';

-- Drop existing tables (reverse order for FK)
DROP TABLE IF EXISTS \`ribbon_consumption\`;
DROP TABLE IF EXISTS \`ribbons\`;
DROP TABLE IF EXISTS \`notifications\`;
DROP TABLE IF EXISTS \`activity_logs\`;
DROP TABLE IF EXISTS \`equipment_requests\`;
DROP TABLE IF EXISTS \`maintenance_schedules\`;
DROP TABLE IF EXISTS \`departments\`;
DROP TABLE IF EXISTS \`hardware_items\`;
DROP TABLE IF EXISTS \`categories\`;

-- 1. categories
CREATE TABLE \`categories\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`name\` VARCHAR(255) NOT NULL,
  \`slug\` VARCHAR(255) NOT NULL,
  \`icon\` VARCHAR(100) NOT NULL DEFAULT 'monitor',
  \`description\` VARCHAR(1000) DEFAULT '',
  \`fields\` LONGTEXT NOT NULL,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`uk_categories_name\` (\`name\`),
  UNIQUE KEY \`uk_categories_slug\` (\`slug\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. hardware_items
CREATE TABLE \`hardware_items\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`category_id\` INT NOT NULL,
  \`asset_number\` VARCHAR(100) NOT NULL,
  \`data\` LONGTEXT NOT NULL,
  \`status\` VARCHAR(50) NOT NULL DEFAULT 'active',
  \`condition\` VARCHAR(50) NOT NULL DEFAULT 'good',
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`uk_hardware_asset_number\` (\`asset_number\`),
  INDEX \`idx_hardware_category\` (\`category_id\`),
  INDEX \`idx_hardware_status\` (\`status\`),
  CONSTRAINT \`fk_hardware_category\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. departments
CREATE TABLE \`departments\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`name\` VARCHAR(255) NOT NULL,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`uk_departments_name\` (\`name\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. maintenance_schedules
CREATE TABLE \`maintenance_schedules\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`hardware_id\` INT DEFAULT NULL,
  \`department\` VARCHAR(255) DEFAULT NULL,
  \`task_name\` VARCHAR(500) NOT NULL,
  \`reason\` VARCHAR(2000) DEFAULT NULL,
  \`scheduled_date\` DATE NOT NULL,
  \`status\` VARCHAR(50) NOT NULL DEFAULT 'pending',
  \`notes\` VARCHAR(2000) DEFAULT NULL,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_schedules_hardware\` (\`hardware_id\`),
  INDEX \`idx_schedules_status\` (\`status\`),
  CONSTRAINT \`fk_schedules_hardware\` FOREIGN KEY (\`hardware_id\`) REFERENCES \`hardware_items\`(\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. equipment_requests
CREATE TABLE \`equipment_requests\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`request_number\` VARCHAR(100) NOT NULL,
  \`category_id\` INT NOT NULL,
  \`requester_name\` VARCHAR(255) NOT NULL,
  \`department\` VARCHAR(255) DEFAULT '',
  \`priority\` VARCHAR(50) NOT NULL DEFAULT 'normal',
  \`reason\` VARCHAR(2000) DEFAULT '',
  \`status\` VARCHAR(50) NOT NULL DEFAULT 'pending',
  \`data\` LONGTEXT NOT NULL,
  \`admin_notes\` VARCHAR(2000) DEFAULT '',
  \`quantity\` INT NOT NULL DEFAULT 1,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`uk_requests_number\` (\`request_number\`),
  INDEX \`idx_requests_status\` (\`status\`),
  INDEX \`idx_requests_category\` (\`category_id\`),
  CONSTRAINT \`fk_requests_category\` FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. activity_logs
CREATE TABLE \`activity_logs\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`action\` VARCHAR(100) NOT NULL,
  \`entity_type\` VARCHAR(100) NOT NULL,
  \`entity_id\` INT DEFAULT NULL,
  \`entity_name\` VARCHAR(500) DEFAULT '',
  \`details\` LONGTEXT,
  \`user_name\` VARCHAR(255) DEFAULT 'System',
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_activity_created\` (\`created_at\`),
  INDEX \`idx_activity_entity\` (\`entity_type\`, \`entity_id\`),
  INDEX \`idx_activity_action\` (\`action\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. notifications
CREATE TABLE \`notifications\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`type\` VARCHAR(100) NOT NULL,
  \`title\` VARCHAR(500) NOT NULL,
  \`message\` VARCHAR(2000) NOT NULL,
  \`entity_type\` VARCHAR(100) DEFAULT NULL,
  \`entity_id\` INT DEFAULT NULL,
  \`is_read\` TINYINT(1) NOT NULL DEFAULT 0,
  \`priority\` VARCHAR(50) NOT NULL DEFAULT 'normal',
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_notifications_read\` (\`is_read\`),
  INDEX \`idx_notifications_type\` (\`type\`),
  INDEX \`idx_notifications_created\` (\`created_at\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. ribbons
CREATE TABLE \`ribbons\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`name\` VARCHAR(500) NOT NULL,
  \`ribbon_type\` VARCHAR(100) NOT NULL DEFAULT 'Wax',
  \`transfer_type\` VARCHAR(100) NOT NULL DEFAULT 'Thermal Transfer',
  \`width_mm\` DECIMAL(10,2) NOT NULL DEFAULT 110.00,
  \`length_m\` DECIMAL(10,2) NOT NULL DEFAULT 300.00,
  \`is_scratch_resistant\` TINYINT(1) NOT NULL DEFAULT 0,
  \`compatible_printers\` LONGTEXT NOT NULL,
  \`stock_quantity\` INT NOT NULL DEFAULT 0,
  \`min_stock\` INT NOT NULL DEFAULT 5,
  \`unit_price\` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  \`supplier\` VARCHAR(500) DEFAULT '',
  \`notes\` VARCHAR(2000) DEFAULT '',
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_ribbons_type\` (\`ribbon_type\`),
  INDEX \`idx_ribbons_stock\` (\`stock_quantity\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. ribbon_consumption
CREATE TABLE \`ribbon_consumption\` (
  \`id\` INT NOT NULL AUTO_INCREMENT,
  \`ribbon_id\` INT NOT NULL,
  \`action_type\` VARCHAR(100) NOT NULL DEFAULT 'consumption',
  \`quantity\` INT NOT NULL DEFAULT 1,
  \`printer_name\` VARCHAR(500) DEFAULT '',
  \`production_line\` VARCHAR(255) DEFAULT '',
  \`department\` VARCHAR(255) DEFAULT '',
  \`operator_name\` VARCHAR(255) DEFAULT '',
  \`notes\` VARCHAR(2000) DEFAULT '',
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_ribbon_consumption_ribbon\` (\`ribbon_id\`),
  INDEX \`idx_ribbon_consumption_action\` (\`action_type\`),
  INDEX \`idx_ribbon_consumption_created\` (\`created_at\`),
  CONSTRAINT \`fk_consumption_ribbon\` FOREIGN KEY (\`ribbon_id\`) REFERENCES \`ribbons\`(\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- DATA FROM SQLITE
-- ============================================================

`;

    // ===================== DATA =====================
    const tables = [
        'categories',
        'hardware_items',
        'departments',
        'maintenance_schedules',
        'equipment_requests',
        'activity_logs',
        'notifications',
        'ribbons',
        'ribbon_consumption'
    ];

    let totalRows = 0;

    for (const table of tables) {
        try {
            const result = db.exec('SELECT * FROM ' + table);
            
            if (!result || result.length === 0 || result[0].values.length === 0) {
                console.log('  ' + table + ': 0 rows');
                sql += '-- ' + table + ': empty\n\n';
                continue;
            }

            const columns = result[0].columns;
            const rows = result[0].values;
            
            console.log('  ' + table + ': ' + rows.length + ' rows');
            totalRows += rows.length;

            sql += '-- ' + table + ' (' + rows.length + ' rows)\n';

            for (const row of rows) {
                const cols = columns.map(c => '`' + c + '`').join(', ');
                const vals = row.map(v => esc(v)).join(', ');
                sql += 'INSERT INTO `' + table + '` (' + cols + ') VALUES (' + vals + ');\n';
            }
            sql += '\n';
        } catch (e) {
            console.log('  ' + table + ': SKIP (' + e.message + ')');
            sql += '-- ' + table + ': Error - ' + e.message + '\n\n';
        }
    }

    sql += 'SET FOREIGN_KEY_CHECKS = 1;\n';

    fs.writeFileSync('./hardware_complete.sql', sql, 'utf8');

    const fileSize = fs.statSync('./hardware_complete.sql').size;
    console.log('\n=== DONE ===');
    console.log('Total: ' + totalRows + ' rows exported');
    console.log('File: hardware_complete.sql (' + (fileSize / 1024).toFixed(1) + ' KB)');
    console.log('\nImport file ini ke phpMyAdmin > tab Import');

    db.close();
}

main().catch(err => {
    console.error('FATAL ERROR:', err);
    process.exit(1);
});
