import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryOne, execute } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();
        const body = await request.json();
        const { status, notes, scheduled_date, department, task_name, reason } = body;

        // Fetch old schedule to check if we are transitioning to "completed"
        const oldSchedule = await queryOne(db, `
            SELECT s.*, c.name as category_name 
            FROM maintenance_schedules s
            LEFT JOIN hardware_items h ON h.id = s.hardware_id
            LEFT JOIN categories c ON c.id = h.category_id
            WHERE s.id = ?
        `, [Number(id)]) as any;

        const updates = [];
        const vals: any[] = [];

        if (status) { updates.push('status = ?'); vals.push(status); }
        if (notes !== undefined) { updates.push('notes = ?'); vals.push(notes); }
        if (scheduled_date) { updates.push('scheduled_date = ?'); vals.push(scheduled_date); }
        if (department) { updates.push('department = ?'); vals.push(department); }
        if (task_name) { updates.push('task_name = ?'); vals.push(task_name); }
        if (reason !== undefined) { updates.push('reason = ?'); vals.push(reason); }

        updates.push('updated_at = CURRENT_TIMESTAMP');
        vals.push(Number(id));

        await execute(db, `UPDATE maintenance_schedules SET ${updates.join(', ')} WHERE id = ?`, vals);

        // Auto-generate predictive maintenance schedule 3 months ahead if marked completed
        if (status === 'completed' && oldSchedule && oldSchedule.status !== 'completed' && oldSchedule.category_name) {
            const catName = oldSchedule.category_name.toLowerCase();

            // Check if it's one of the targeted categories
            const isLaptop = catName.includes('laptop');
            const isPrinter = catName.includes('printer');
            const isPC = catName.includes('pc') || catName.includes('desktop');

            if (isLaptop || isPrinter || isPC) {
                // Determine the next schedule date (3 months from now)
                const nextDate = new Date();
                nextDate.setMonth(nextDate.getMonth() + 3);

                const newDateStr = nextDate.toISOString().split('T')[0];

                // Check if a future schedule already exists for this hardware on the same date
                const exist = await queryOne(db, "SELECT id FROM maintenance_schedules WHERE hardware_id = ? AND scheduled_date = ?", [oldSchedule.hardware_id, newDateStr]);

                if (!exist) {
                    await execute(db, `
                        INSERT INTO maintenance_schedules (hardware_id, department, task_name, scheduled_date, status, reason)
                        VALUES (?, ?, ?, ?, 'pending', 'Automatic Predictive Maintenance (3 Months)')
                    `, [oldSchedule.hardware_id, oldSchedule.department || '', oldSchedule.task_name, newDateStr]);
                }
            }
        }

        return NextResponse.json({ message: 'Success' });
    } catch (error) {
        console.error('Error updating schedule:', error);
        return NextResponse.json({ error: 'Failed to update schedule' }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();
        await execute(db, 'DELETE FROM maintenance_schedules WHERE id = ?', [Number(id)]);
        return NextResponse.json({ message: 'Success' });
    } catch (error) {
        console.error('Error deleting schedule:', error);
        return NextResponse.json({ error: 'Failed to delete schedule' }, { status: 500 });
    }
}
