import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute, localNow } from '@/lib/database';

export const dynamic = 'force-dynamic';
import { HardwareItem } from '@/lib/types';

function parseRow(row: Record<string, unknown>): HardwareItem {
    let next_maintenance_date: string | undefined = undefined;
    let latest_maintenance_status: 'pending' | 'completed' | undefined = undefined;

    const catSlug = (row.category_slug as string || '').toLowerCase();
    const isMaintenanceSubj = ['laptop', 'pc', 'printer'].includes(catSlug) || catSlug.includes('desktop');

    if (isMaintenanceSubj) {
        if (row.last_maintenance_date) {
            const nextDate = new Date(row.last_maintenance_date as string);
            nextDate.setMonth(nextDate.getMonth() + 3);

            next_maintenance_date = nextDate.toISOString().split('T')[0];

            const now = new Date();
            const todayStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
            const nextStr = next_maintenance_date;

            if (todayStr < nextStr) {
                latest_maintenance_status = 'completed';
            } else {
                latest_maintenance_status = 'pending';
            }
        } else {
            latest_maintenance_status = 'pending';
        }
    }

    let parsedData = row.data;
    if (typeof parsedData === 'string') {
        try { parsedData = JSON.parse(parsedData); } catch { parsedData = {}; }
    }

    return {
        id: row.id as number,
        category_id: row.category_id as number,
        asset_number: row.asset_number as string,
        data: parsedData as Record<string, unknown>,
        status: row.status as HardwareItem['status'],
        condition: row.condition as HardwareItem['condition'],
        created_at: row.created_at as string,
        updated_at: row.updated_at as string,
        category_name: row.category_name as string | undefined,
        category_slug: row.category_slug as string | undefined,
        category_icon: row.category_icon as string | undefined,
        next_maintenance_date,
        last_maintenance_date: row.last_maintenance_date as string | undefined,
        latest_maintenance_status,
    };
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();
        const row = await queryOne(db, `
      SELECT h.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon,
        (SELECT scheduled_date FROM maintenance_schedules ms WHERE ms.hardware_id = h.id AND ms.status = 'completed' ORDER BY scheduled_date DESC LIMIT 1) as last_maintenance_date
      FROM hardware_items h JOIN categories c ON h.category_id = c.id WHERE h.id = ?
    `, [Number(id)]);

        if (!row) {
            return NextResponse.json({ error: 'Hardware item not found' }, { status: 404 });
        }

        return NextResponse.json(parseRow(row));
    } catch (error) {
        console.error('Error fetching hardware item:', error);
        return NextResponse.json({ error: 'Failed to fetch hardware item' }, { status: 500 });
    }
}

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();
        const body = await request.json();
        const { asset_number, data, status, condition, category_id } = body;

        const existing = await queryOne(db, 'SELECT * FROM hardware_items WHERE id = ?', [Number(id)]);
        if (!existing) {
            return NextResponse.json({ error: 'Hardware item not found' }, { status: 404 });
        }

        if (asset_number && asset_number !== existing.asset_number) {
            const dup = await queryOne(db, 'SELECT id FROM hardware_items WHERE asset_number = ? AND id != ?', [asset_number, Number(id)]);
            if (dup) {
                return NextResponse.json({ error: 'Asset number already exists' }, { status: 409 });
            }
        }

        const existingDataStr = typeof existing.data === 'string' ? existing.data as string : JSON.stringify(existing.data || {});
        let finalData = data ? { ...data } : JSON.parse(existingDataStr);
        const finalStatus = status || existing.status as string;

        // Preserve or assign maintenance_start_date if in maintenance
        if (finalStatus === 'maintenance') {
            const existingDataParsed = JSON.parse(existingDataStr);
            if (existing.status !== 'maintenance' || !existingDataParsed.maintenance_start_date) {
                finalData.maintenance_start_date = new Date().toISOString();
            } else {
                finalData.maintenance_start_date = existingDataParsed.maintenance_start_date;
            }
        } else {
            delete finalData.maintenance_start_date;
        }

        await execute(db, `UPDATE hardware_items SET category_id = ?, asset_number = ?, data = ?, status = ?, \`condition\` = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [
                category_id || existing.category_id as number,
                asset_number || existing.asset_number as string,
                JSON.stringify(finalData),
                finalStatus,
                condition || existing.condition as string,
                Number(id)
            ]
        );

        const updated = await queryOne(db, `
      SELECT h.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon,
        (SELECT scheduled_date FROM maintenance_schedules ms WHERE ms.hardware_id = h.id AND ms.status = 'completed' ORDER BY scheduled_date DESC LIMIT 1) as last_maintenance_date
      FROM hardware_items h JOIN categories c ON h.category_id = c.id WHERE h.id = ?
    `, [Number(id)]);

        // Log activity
        try {
            const action = (status && status !== existing.status) ? 'status_change' : 'update';
            const details: Record<string, unknown> = { asset_number: asset_number || existing.asset_number };
            if (status && status !== existing.status) { details.from = existing.status; details.to = status; }
            await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
                [action, 'hardware', Number(id), (asset_number || existing.asset_number) as string, JSON.stringify(details), localNow()]
            );
        } catch (e) { /* ignore */ }

        return NextResponse.json(parseRow(updated!));
    } catch (error) {
        console.error('Error updating hardware item:', error);
        return NextResponse.json({ error: 'Failed to update hardware item' }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();

        const existing = await queryOne(db, 'SELECT * FROM hardware_items WHERE id = ?', [Number(id)]);
        if (!existing) {
            return NextResponse.json({ error: 'Hardware item not found' }, { status: 404 });
        }

        await execute(db, 'DELETE FROM hardware_items WHERE id = ?', [Number(id)]);

        // Log activity
        try {
            await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
                ['delete', 'hardware', Number(id), existing.asset_number as string, JSON.stringify({ status: existing.status }), localNow()]
            );
        } catch (e) { /* ignore */ }

        return NextResponse.json({ message: 'Hardware item deleted successfully' });
    } catch (error) {
        console.error('Error deleting hardware item:', error);
        return NextResponse.json({ error: 'Failed to delete hardware item' }, { status: 500 });
    }
}
