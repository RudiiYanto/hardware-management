export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getDatabase, queryAll } from '@/lib/database';

export async function GET() {
    try {
        const db = await getDatabase();
        // check latest PC items added (category_id = 1)
        const rows = await queryAll(db, "SELECT * FROM hardware_items WHERE category_id = 1 ORDER BY id DESC LIMIT 5");
        
        return NextResponse.json({ rows });
    } catch (e) {
        return NextResponse.json({ error: String(e) }, { status: 500 });
    }
}
