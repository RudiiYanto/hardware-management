import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute, localNow } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const db = await getDatabase();
        const { searchParams } = new URL(request.url);
        const ribbonId = searchParams.get('ribbon_id');
        const actionType = searchParams.get('action_type');
        const search = searchParams.get('search');
        const limit = parseInt(searchParams.get('limit') || '100');
        const offset = parseInt(searchParams.get('offset') || '0');

        let sql = `
            SELECT rc.*, r.name as ribbon_name, r.ribbon_type
            FROM ribbon_consumption rc
            JOIN ribbons r ON rc.ribbon_id = r.id
            WHERE 1=1
        `;
        const params: any[] = [];

        if (ribbonId) {
            sql += ' AND rc.ribbon_id = ?';
            params.push(Number(ribbonId));
        }
        if (actionType && actionType !== 'all') {
            sql += ' AND rc.action_type = ?';
            params.push(actionType);
        }
        if (search) {
            sql += ' AND (r.name LIKE ? OR rc.printer_name LIKE ? OR rc.production_line LIKE ? OR rc.operator_name LIKE ? OR rc.department LIKE ?)';
            const s = `%${search}%`;
            params.push(s, s, s, s, s);
        }

        const countSql = sql.replace(/SELECT rc\.\*, r\.name as ribbon_name, r\.ribbon_type/, 'SELECT COUNT(*) as count');
        const countRow = await queryOne(db, countSql, params);
        const total = (countRow?.count as number) || 0;

        sql += ' ORDER BY rc.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const rows = await queryAll(db, sql, params);

        // Summary stats
        const summaryByRibbon = await queryAll(db, `
            SELECT r.id, r.name, r.ribbon_type, r.stock_quantity,
                COALESCE(SUM(CASE WHEN rc.action_type = 'issue' THEN rc.quantity ELSE 0 END), 0) as total_issued,
                COALESCE(SUM(CASE WHEN rc.action_type = 'consumption' THEN rc.quantity ELSE 0 END), 0) as total_consumed,
                COALESCE(SUM(CASE WHEN rc.action_type = 'return' THEN rc.quantity ELSE 0 END), 0) as total_returned
            FROM ribbons r
            LEFT JOIN ribbon_consumption rc ON r.id = rc.ribbon_id
            GROUP BY r.id, r.name, r.ribbon_type, r.stock_quantity
            ORDER BY total_consumed DESC
        `);

        const summaryByPrinter = await queryAll(db, `
            SELECT rc.printer_name, 
                COUNT(*) as transaction_count,
                COALESCE(SUM(CASE WHEN rc.action_type IN ('issue', 'consumption') THEN rc.quantity ELSE 0 END), 0) as total_used
            FROM ribbon_consumption rc
            WHERE rc.printer_name != ''
            GROUP BY rc.printer_name
            ORDER BY total_used DESC
            LIMIT 20
        `);

        return NextResponse.json({
            records: rows,
            total,
            limit,
            offset,
            summaryByRibbon,
            summaryByPrinter,
        });
    } catch (error) {
        console.error('Error fetching ribbon consumption:', error);
        return NextResponse.json({ records: [], total: 0, limit: 100, offset: 0, summaryByRibbon: [], summaryByPrinter: [] });
    }
}

export async function POST(request: NextRequest) {
    try {
        const db = await getDatabase();
        const body = await request.json();
        const { ribbon_id, action_type, quantity, printer_name, production_line, department, operator_name, notes } = body;

        if (!ribbon_id || !action_type || !quantity || quantity <= 0) {
            return NextResponse.json({ error: 'Ribbon, action type, and quantity are required' }, { status: 400 });
        }

        // Validate ribbon exists
        const ribbon = await queryOne(db, 'SELECT * FROM ribbons WHERE id = ?', [ribbon_id]);
        if (!ribbon) {
            return NextResponse.json({ error: 'Ribbon not found' }, { status: 404 });
        }

        const currentStock = ribbon.stock_quantity as number;

        // Validate stock for issue/consumption
        if ((action_type === 'issue' || action_type === 'consumption') && quantity > currentStock) {
            return NextResponse.json({ error: `Insufficient stock. Current stock: ${currentStock}` }, { status: 400 });
        }

        const now = localNow();

        // Insert consumption record
        const id = await execute(db, `
            INSERT INTO ribbon_consumption (ribbon_id, action_type, quantity, printer_name, production_line, department, operator_name, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [ribbon_id, action_type, quantity, printer_name || '', production_line || '', department || '', operator_name || '', notes || '', now]);

        // Update stock
        let newStock = currentStock;
        if (action_type === 'issue' || action_type === 'consumption') {
            newStock = currentStock - quantity;
        } else if (action_type === 'return') {
            newStock = currentStock + quantity;
        } else if (action_type === 'adjustment') {
            newStock = quantity; // adjustment sets absolute value
        }

        await execute(db, 'UPDATE ribbons SET stock_quantity = ?, updated_at = ? WHERE id = ?', [newStock, now, ribbon_id]);

        // Log activity
        try {
            await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [action_type, 'ribbon_consumption', id, ribbon.name as string, JSON.stringify({ quantity, printer_name, action_type, new_stock: newStock }), operator_name || 'System', now]
            );
        } catch (e) { /* ignore */ }

        return NextResponse.json({ id, new_stock: newStock }, { status: 201 });
    } catch (error) {
        console.error('Error recording consumption:', error);
        return NextResponse.json({ error: 'Failed to record consumption' }, { status: 500 });
    }
}
