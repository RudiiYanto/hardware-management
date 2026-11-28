import mysql, { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';

let pool: Pool | null = null;

export async function getDatabase(): Promise<Pool> {
    if (pool) return pool;

    pool = mysql.createPool({
        host: process.env.MYSQL_HOST || '127.0.0.1',
        port: parseInt(process.env.MYSQL_PORT || '3306'),
        user: process.env.MYSQL_USER || 'root',
        password: process.env.MYSQL_PASSWORD || '',
        database: process.env.MYSQL_DATABASE || 'hardware',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        supportBigNumbers: true,
        bigNumberStrings: false, // converts BigInt to Number (if safe)
        dateStrings: true, // so JS doesn't auto-convert dates confusingly
    });

    return pool;
}

// Helper to convert BigInt to Number in query results
function sanitizeRow(row: any): any {
    if (!row) return row;
    const sanitized = { ...row };
    for (const key in sanitized) {
        if (typeof sanitized[key] === 'bigint') {
            sanitized[key] = Number(sanitized[key]);
        }
    }
    return sanitized;
}

// Helper to run a query and get rows as objects
export async function queryAll(db: Pool, sql: string, params: any[] = []): Promise<Record<string, unknown>[]> {
    const [rows] = await db.query<RowDataPacket[]>(sql, params);
    return rows.map(sanitizeRow) as Record<string, unknown>[];
}

// Helper to run a query and get a single row as object
export async function queryOne(db: Pool, sql: string, params: any[] = []): Promise<Record<string, unknown> | null> {
    const [rows] = await db.query<RowDataPacket[]>(sql, params);
    return (rows.length > 0 ? sanitizeRow(rows[0]) : null) as Record<string, unknown> | null;
}

// Helper to run an insert/update/delete and get insertId
export async function execute(db: Pool, sql: string, params: any[] = []): Promise<number> {
    const [result] = await db.execute<ResultSetHeader>(sql, params);
    return result.insertId;
}

// Get current local time as a MySQL-compatible string (YYYY-MM-DD HH:MM:SS)
export function localNow(): string {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')} ${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}:${String(n.getSeconds()).padStart(2, '0')}`;
}

// Get today's local date as YYYY-MM-DD
export function localToday(): string {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

// Backward-compatible triggerSync (no-op for MySQL)
export function triggerSync() {
    return;
}
