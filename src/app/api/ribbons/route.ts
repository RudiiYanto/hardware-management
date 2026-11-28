import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const db = await getDatabase();
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search') || '';
        const ribbonType = searchParams.get('ribbon_type') || '';
        const lowStock = searchParams.get('low_stock') === 'true';

        let sql = 'SELECT * FROM ribbons WHERE 1=1';
        const params: any[] = [];

        if (search) {
            sql += ' AND (name LIKE ? OR supplier LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }
        if (ribbonType) {
            sql += ' AND ribbon_type = ?';
            params.push(ribbonType);
        }
        if (lowStock) {
            sql += ' AND stock_quantity <= min_stock';
        }

        sql += ' ORDER BY name ASC';
        const rows = await queryAll(db, sql, params);
        const ribbons = rows.map(r => ({
            ...r,
            compatible_printers: typeof r.compatible_printers === 'string' ? JSON.parse(r.compatible_printers as string) : r.compatible_printers,
        }));

        // Calculate stats
        const allRows = await queryAll(db, 'SELECT * FROM ribbons');
        const totalConsumptionRow = await queryOne(db, 'SELECT COALESCE(SUM(quantity), 0) as total FROM ribbon_consumption WHERE action_type = \'consumption\'');

        const stats = {
            totalRibbons: allRows.length,
            totalStock: allRows.reduce((sum, r) => sum + (r.stock_quantity as number || 0), 0),
            lowStockCount: allRows.filter(r => (r.stock_quantity as number) <= (r.min_stock as number)).length,
            totalConsumption: (totalConsumptionRow?.total as number) || 0,
        };

        return NextResponse.json({ ribbons, stats });
    } catch (error) {
        console.error('Error fetching ribbons:', error);
        return NextResponse.json({ ribbons: [], stats: { totalRibbons: 0, totalStock: 0, lowStockCount: 0, totalConsumption: 0 } });
    }
}

export async function POST(request: NextRequest) {
    try {
        const db = await getDatabase();
        const body = await request.json();

        const id = await execute(db, `INSERT INTO ribbons (name, ribbon_type, transfer_type, width_mm, length_m, is_scratch_resistant, compatible_printers, stock_quantity, min_stock, unit_price, supplier, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                body.name, body.ribbon_type || 'Wax', body.transfer_type || 'Thermal Transfer',
                body.width_mm || 110, body.length_m || 300, body.is_scratch_resistant ? 1 : 0,
                JSON.stringify(body.compatible_printers || []), body.stock_quantity || 0,
                body.min_stock || 5, body.unit_price || 0, body.supplier || '', body.notes || ''
            ]
        );

        const newRibbon = await queryOne(db, 'SELECT * FROM ribbons WHERE id = ?', [id]);
        return NextResponse.json({
            ...newRibbon,
            compatible_printers: typeof newRibbon!.compatible_printers === 'string' ? JSON.parse(newRibbon!.compatible_printers as string) : newRibbon!.compatible_printers,
        }, { status: 201 });
    } catch (error) {
        console.error('Error creating ribbon:', error);
        return NextResponse.json({ error: 'Failed to create ribbon' }, { status: 500 });
    }
}
