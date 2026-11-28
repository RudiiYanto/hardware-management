import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, execute, queryOne } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const db = await getDatabase();
        const rows = await queryAll(db, `SELECT name FROM departments ORDER BY name ASC`);
        const departments = rows.map(r => r.name as string).filter(Boolean);
        return NextResponse.json(departments);
    } catch (error) {
        console.error('Error fetching departments:', error);
        return NextResponse.json({ error: 'Failed to fetch departments' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const { name } = await request.json();
        if (!name || typeof name !== 'string' || !name.trim()) {
            return NextResponse.json({ error: 'Invalid name' }, { status: 400 });
        }
        
        const db = await getDatabase();
        await execute(db, `INSERT INTO departments (name) VALUES (?)`, [name.trim()]);
        return NextResponse.json({ success: true, name: name.trim() });
    } catch (error: any) {
        if (error.code === 'ER_DUP_ENTRY' || (error.message && error.message.includes('Duplicate'))) {
            return NextResponse.json({ error: 'Department already exists' }, { status: 409 });
        }
        console.error('Error adding department:', error);
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}

export async function PUT(request: NextRequest) {
    try {
        const { oldName, newName } = await request.json();
        if (!oldName || !newName || !newName.trim()) {
            return NextResponse.json({ error: 'Invalid names' }, { status: 400 });
        }

        const db = await getDatabase();
        const finalName = newName.trim();

        // Check if new name already exists
        const exists = await queryOne(db, `SELECT id FROM departments WHERE name = ?`, [finalName]);
        if (exists && oldName !== finalName) {
            return NextResponse.json({ error: 'Department with that name already exists' }, { status: 409 });
        }

        await execute(db, `UPDATE departments SET name = ? WHERE name = ?`, [finalName, oldName]);

        // Update referencing hardware_items
        const items = await queryAll(db, `SELECT id, data FROM hardware_items WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.department')) = ?`, [oldName]);
        for (const item of items) {
            const parsed = typeof item.data === 'string' ? JSON.parse(item.data as string) : item.data;
            (parsed as Record<string, unknown>).department = finalName;
            await execute(db, `UPDATE hardware_items SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [JSON.stringify(parsed), item.id as number]);
        }

        return NextResponse.json({ success: true, oldName, newName: finalName });
    } catch (error) {
        console.error('Error editing department:', error);
        return NextResponse.json({ error: 'Failed to edit department' }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const name = searchParams.get('name');
        if (!name) return NextResponse.json({ error: 'Missing name' }, { status: 400 });

        const db = await getDatabase();
        await execute(db, `DELETE FROM departments WHERE name = ?`, [name]);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error deleting department:', error);
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}
