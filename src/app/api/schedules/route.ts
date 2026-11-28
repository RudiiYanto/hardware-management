import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute, localNow } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const db = await getDatabase();
        const { searchParams } = new URL(request.url);

        const status = searchParams.get('status');
        const department = searchParams.get('department');
        const limit = parseInt(searchParams.get('limit') || '50');
        const offset = parseInt(searchParams.get('offset') || '0');
        const sort = searchParams.get('sort') || 'date_asc';

        let sql = `
            SELECT ms.*, 
                h.asset_number, h.data as hardware_data, h.status as hardware_status,
                c.name as category_name, c.slug as category_slug, c.icon as category_icon
            FROM maintenance_schedules ms
            LEFT JOIN hardware_items h ON ms.hardware_id = h.id
            LEFT JOIN categories c ON h.category_id = c.id
            WHERE 1=1
        `;
        const params: any[] = [];

        if (status && status !== 'all') {
            sql += ' AND ms.status = ?';
            params.push(status);
        }

        if (department && department !== 'all') {
            sql += ' AND ms.department = ?';
            params.push(department);
        }

        let orderBy = 'ms.scheduled_date ASC';
        if (sort === 'date_desc') orderBy = 'ms.scheduled_date DESC';
        else if (sort === 'created_desc') orderBy = 'ms.created_at DESC';

        const countSql = sql.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as count FROM');
        const countRow = await queryOne(db, countSql, params);
        const total = (countRow?.count as number) || 0;

        sql += ` ORDER BY ${orderBy} LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const rows = await queryAll(db, sql, params);

        const schedules = rows.map(r => ({
            ...r,
            hardware_data: typeof r.hardware_data === 'string' ? JSON.parse(r.hardware_data as string) : r.hardware_data,
        }));

        return NextResponse.json({ schedules, total, limit, offset });
    } catch (error) {
        console.error('Error fetching schedules:', error);
        return NextResponse.json({ error: 'Failed to fetch schedules' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const db = await getDatabase();
        const body = await request.json();
        const { hardware_id, department, task_name, scheduled_date, notes, reason } = body;

        if (!task_name || !scheduled_date) {
            return NextResponse.json({ error: 'Task name and scheduled date are required' }, { status: 400 });
        }

        // Check for existing schedule on the same date for this hardware
        if (hardware_id) {
            const existing = await queryOne(db,
                `SELECT id FROM maintenance_schedules WHERE hardware_id = ? AND scheduled_date = ? AND status = 'pending'`,
                [hardware_id, scheduled_date]
            );
            if (existing) {
                // Update existing
                await execute(db,
                    `UPDATE maintenance_schedules SET task_name = ?, notes = ?, reason = ?, department = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                    [task_name, notes || '', reason || '', department || '', existing.id as number]
                );
                return NextResponse.json({ message: 'Schedule updated', id: existing.id });
            }
        }

        const status = body.status || 'pending';

        const id = await execute(db,
            `INSERT INTO maintenance_schedules (hardware_id, department, task_name, reason, scheduled_date, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [hardware_id || null, department || '', task_name, reason || '', scheduled_date, notes || '', status]
        );

        if (status === 'completed' && hardware_id) {
            const oldHardware = await queryOne(db, `
                SELECT h.id, c.name as category_name
                FROM hardware_items h
                LEFT JOIN categories c ON c.id = h.category_id
                WHERE h.id = ?
            `, [hardware_id]) as any;

            if (oldHardware && oldHardware.category_name) {
                const catName = oldHardware.category_name.toLowerCase();
                const isLaptop = catName.includes('laptop');
                const isPrinter = catName.includes('printer');
                const isPC = catName.includes('pc') || catName.includes('desktop');

                if (isLaptop || isPrinter || isPC) {
                    const nextDate = new Date();
                    nextDate.setMonth(nextDate.getMonth() + 3);
                    const newDateStr = nextDate.toISOString().split('T')[0];

                    const exist = await queryOne(db, "SELECT id FROM maintenance_schedules WHERE hardware_id = ? AND scheduled_date = ?", [hardware_id, newDateStr]);
                    if (!exist) {
                        await execute(db, `
                            INSERT INTO maintenance_schedules (hardware_id, department, task_name, scheduled_date, status, reason)
                            VALUES (?, ?, ?, ?, 'pending', 'Automatic Predictive Maintenance (3 Months)')
                        `, [hardware_id, department || '', task_name, newDateStr]);
                    }
                }
            }
        }

        // Log activity
        try {
            await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
                ['create', 'schedule', id as number, task_name, JSON.stringify({ scheduled_date, department: department || '' }), localNow()]
            );
        } catch (e) { /* ignore */ }

        return NextResponse.json({ message: 'Schedule created', id }, { status: 201 });
    } catch (error) {
        console.error('Error creating schedule:', error);
        return NextResponse.json({ error: 'Failed to create schedule' }, { status: 500 });
    }
}
