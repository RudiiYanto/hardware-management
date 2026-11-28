import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute } from '@/lib/database';

export const dynamic = 'force-dynamic';
import { Category } from '@/lib/types';

export async function GET() {
    try {
        const db = await getDatabase();
        const rows = await queryAll(db, 'SELECT * FROM categories ORDER BY name ASC');
        const categories: Category[] = rows.map(row => ({
            id: row.id as number,
            name: row.name as string,
            slug: row.slug as string,
            icon: row.icon as string,
            description: row.description as string,
            fields: typeof row.fields === 'string' ? JSON.parse(row.fields as string) : row.fields,
            created_at: row.created_at as string,
            updated_at: row.updated_at as string,
        }));
        return NextResponse.json(categories);
    } catch (error) {
        console.error('Error fetching categories:', error);
        return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const db = await getDatabase();
        const body = await request.json();
        const { name, icon, description, fields } = body;

        if (!name || !fields || !Array.isArray(fields)) {
            return NextResponse.json({ error: 'Name and fields are required' }, { status: 400 });
        }

        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

        const existing = await queryOne(db, 'SELECT id FROM categories WHERE slug = ?', [slug]);
        if (existing) {
            return NextResponse.json({ error: 'Category with this name already exists' }, { status: 409 });
        }

        const id = await execute(db, `INSERT INTO categories (name, slug, icon, description, fields) VALUES (?, ?, ?, ?, ?)`,
            [name, slug, icon || 'box', description || '', JSON.stringify(fields)]
        );

        const newCat = await queryOne(db, 'SELECT * FROM categories WHERE id = ?', [id]);

        return NextResponse.json({
            ...newCat,
            fields: typeof newCat!.fields === 'string' ? JSON.parse(newCat!.fields as string) : newCat!.fields,
        }, { status: 201 });
    } catch (error) {
        console.error('Error creating category:', error);
        return NextResponse.json({ error: 'Failed to create category' }, { status: 500 });
    }
}
