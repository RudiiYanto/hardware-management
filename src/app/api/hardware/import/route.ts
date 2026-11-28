export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryOne, execute } from '@/lib/database';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { category_id, items } = body;

        if (!category_id || !items || !Array.isArray(items)) {
            return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 });
        }

        const db = await getDatabase();

        let inserted = 0;
        let updated = 0;

        for (const item of items) {
            if (!item.asset_number) continue;

            const dup = await queryOne(db, 'SELECT id, data FROM hardware_items WHERE asset_number = ?', [item.asset_number]);
            if (dup) {
                const oldData = typeof dup.data === 'string' ? JSON.parse(dup.data) : (dup.data || {});
                const mergedData = { ...oldData, ...item.data };
                await execute(db,
                    `UPDATE hardware_items SET category_id = ?, data = ?, status = ?, \`condition\` = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                    [category_id, JSON.stringify(mergedData), item.status || 'active', item.condition || 'good', dup.id]
                );
                updated++;
                continue;
            }

            await execute(db,
                `INSERT INTO hardware_items (category_id, asset_number, data, status, \`condition\`) VALUES (?, ?, ?, ?, ?)`,
                [
                    category_id,
                    item.asset_number,
                    JSON.stringify(item.data || {}),
                    item.status || 'active',
                    item.condition || 'good'
                ]
            );
            inserted++;
        }

        return NextResponse.json({ message: 'Import berhasil', inserted, updated });
    } catch (error) {
        console.error('Error batch import:', error);
        return NextResponse.json({ error: 'Gagal memproses file import' }, { status: 500 });
    }
}
