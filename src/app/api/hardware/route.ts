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

    // Parse data: handle both string and object
    let parsedData = row.data;
    if (typeof parsedData === 'string') {
        try { parsedData = JSON.parse(parsedData); } catch { parsedData = {}; }
    }

    return {
        id: row.id as number,
        category_id: row.category_id as number,
        asset_number: row.asset_number as string,
        data: parsedData as Record<string, string | number>,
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
        repair_count: row.repair_count as number | undefined,
    };
}

export async function GET(request: NextRequest) {
    try {
        const db = await getDatabase();
        const { searchParams } = new URL(request.url);
        const categoryId = searchParams.get('category_id');
        const search = searchParams.get('search');
        const status = searchParams.get('status');
        const condition = searchParams.get('condition');
        const department = searchParams.get('department');
        const sort = searchParams.get('sort') || 'newest';
        const page = parseInt(searchParams.get('page') || '1');
        const limit = parseInt(searchParams.get('limit') || '50');
        const offset = (page - 1) * limit;

        let query = `
      SELECT h.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon,
        (SELECT scheduled_date FROM maintenance_schedules ms WHERE ms.hardware_id = h.id AND ms.status = 'completed' ORDER BY scheduled_date DESC LIMIT 1) as last_maintenance_date,
        COALESCE(CAST(JSON_EXTRACT(h.data, '$.repair_count_log') AS UNSIGNED), 0) as repair_count
      FROM hardware_items h
      JOIN categories c ON h.category_id = c.id
      WHERE 1=1
    `;
        let countQuery = `
      SELECT COUNT(*) as total
      FROM hardware_items h
      JOIN categories c ON h.category_id = c.id
      WHERE 1=1
    `;
        const params: any[] = [];
        const countParams: any[] = [];

        if (categoryId) {
            query += ' AND h.category_id = ?';
            countQuery += ' AND h.category_id = ?';
            params.push(parseInt(categoryId));
            countParams.push(parseInt(categoryId));
        }

        if (status) {
            query += ' AND h.status = ?';
            countQuery += ' AND h.status = ?';
            params.push(status);
            countParams.push(status);
        }

        if (condition) {
            query += ' AND h.`condition` = ?';
            countQuery += ' AND h.`condition` = ?';
            params.push(condition);
            countParams.push(condition);
        }

        if (department) {
            query += ` AND JSON_UNQUOTE(JSON_EXTRACT(h.data, '$.department')) = ?`;
            countQuery += ` AND JSON_UNQUOTE(JSON_EXTRACT(h.data, '$.department')) = ?`;
            params.push(department);
            countParams.push(department);
        }

        if (search) {
            query += ' AND (h.asset_number LIKE ? OR h.data LIKE ?)';
            countQuery += ' AND (h.asset_number LIKE ? OR h.data LIKE ?)';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm);
            countParams.push(searchTerm, searchTerm);
        }

        let orderBy = 'h.updated_at DESC';
        if (sort === 'oldest') orderBy = 'h.updated_at ASC';
        else if (sort === 'asset_asc') orderBy = 'h.asset_number ASC';
        else if (sort === 'asset_desc') orderBy = 'h.asset_number DESC';

        query += ` ORDER BY ${orderBy} LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const rows = await queryAll(db, query, params);
        const countRow = await queryOne(db, countQuery, countParams);
        const total = (countRow?.total as number) || 0;

        const items: HardwareItem[] = rows.map(parseRow);

        return NextResponse.json({
            items,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('Error fetching hardware items:', error);
        return NextResponse.json({ error: 'Failed to fetch hardware items', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const db = await getDatabase();
        const body = await request.json();
        const { category_id, asset_number, data, status, condition } = body;

        if (!category_id || !asset_number) {
            return NextResponse.json({ error: 'Category ID and asset number are required' }, { status: 400 });
        }

        const existingAsset = await queryOne(db, 'SELECT id FROM hardware_items WHERE asset_number = ?', [asset_number]);
        if (existingAsset) {
            return NextResponse.json({ error: 'Asset number already exists' }, { status: 409 });
        }

        let finalData = data ? { ...data } : {};
        if (status === 'maintenance') {
            finalData.maintenance_start_date = new Date().toISOString();
        }

        const id = await execute(db, `INSERT INTO hardware_items (category_id, asset_number, data, status, \`condition\`) VALUES (?, ?, ?, ?, ?)`,
            [category_id, asset_number, JSON.stringify(finalData), status || 'active', condition || 'good']
        );

        const newItem = await queryOne(db, `
      SELECT h.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon
      FROM hardware_items h JOIN categories c ON h.category_id = c.id WHERE h.id = ?
    `, [id]);

        // Log activity
        try {
            await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
                ['create', 'hardware', id as number, asset_number, JSON.stringify({ category: (newItem as Record<string,unknown>)?.category_name || '', status: status || 'active' }), localNow()]
            );
        } catch (e) { /* ignore logging errors */ }

        return NextResponse.json(parseRow(newItem!), { status: 201 });
    } catch (error) {
        console.error('Error creating hardware item:', error);
        return NextResponse.json({ error: 'Failed to create hardware item', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
    }
}
