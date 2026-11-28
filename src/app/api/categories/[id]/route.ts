import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryOne, execute } from '@/lib/database';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();
        const row = await queryOne(db, 'SELECT * FROM categories WHERE id = ?', [Number(id)]);

        if (!row) {
            return NextResponse.json({ error: 'Category not found' }, { status: 404 });
        }

        return NextResponse.json({
            ...row,
            fields: typeof row.fields === 'string' ? JSON.parse(row.fields as string) : row.fields,
        });
    } catch (error) {
        console.error('Error fetching category:', error);
        return NextResponse.json({ error: 'Failed to fetch category' }, { status: 500 });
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
        const { name, icon, description, fields } = body;

        const existing = await queryOne(db, 'SELECT * FROM categories WHERE id = ?', [Number(id)]);
        if (!existing) {
            return NextResponse.json({ error: 'Category not found' }, { status: 404 });
        }

        const slug = name
            ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
            : existing.slug as string;

        const existingFields = typeof existing.fields === 'string' ? existing.fields as string : JSON.stringify(existing.fields);

        await execute(db, `UPDATE categories SET name = ?, slug = ?, icon = ?, description = ?, fields = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [
                name || existing.name as string,
                slug,
                icon || existing.icon as string,
                description !== undefined ? description : existing.description as string,
                fields ? JSON.stringify(fields) : existingFields,
                Number(id)
            ]
        );

        const updated = await queryOne(db, 'SELECT * FROM categories WHERE id = ?', [Number(id)]);

        return NextResponse.json({
            ...updated,
            fields: typeof updated!.fields === 'string' ? JSON.parse(updated!.fields as string) : updated!.fields,
        });
    } catch (error) {
        console.error('Error updating category:', error);
        return NextResponse.json({ error: 'Failed to update category' }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();

        const existing = await queryOne(db, 'SELECT * FROM categories WHERE id = ?', [Number(id)]);
        if (!existing) {
            return NextResponse.json({ error: 'Category not found' }, { status: 404 });
        }

        await execute(db, 'DELETE FROM hardware_items WHERE category_id = ?', [Number(id)]);
        await execute(db, 'DELETE FROM categories WHERE id = ?', [Number(id)]);

        return NextResponse.json({ message: 'Category deleted successfully' });
    } catch (error) {
        console.error('Error deleting category:', error);
        return NextResponse.json({ error: 'Failed to delete category' }, { status: 500 });
    }
}
