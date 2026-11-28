import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryOne, execute } from '@/lib/database';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();
        const row = await queryOne(db, 'SELECT * FROM ribbons WHERE id = ?', [Number(id)]);
        if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });

        return NextResponse.json({
            ...row,
            compatible_printers: typeof row.compatible_printers === 'string' ? JSON.parse(row.compatible_printers as string) : row.compatible_printers,
        });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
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

        await execute(db, `UPDATE ribbons SET name = ?, ribbon_type = ?, transfer_type = ?, width_mm = ?, length_m = ?, is_scratch_resistant = ?, compatible_printers = ?, stock_quantity = ?, min_stock = ?, unit_price = ?, supplier = ?, notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [
                body.name, body.ribbon_type, body.transfer_type,
                body.width_mm, body.length_m, body.is_scratch_resistant ? 1 : 0,
                JSON.stringify(body.compatible_printers || []), body.stock_quantity,
                body.min_stock, body.unit_price, body.supplier || '', body.notes || '',
                Number(id)
            ]
        );

        const updated = await queryOne(db, 'SELECT * FROM ribbons WHERE id = ?', [Number(id)]);
        return NextResponse.json({
            ...updated,
            compatible_printers: typeof updated!.compatible_printers === 'string' ? JSON.parse(updated!.compatible_printers as string) : updated!.compatible_printers,
        });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const db = await getDatabase();
        await execute(db, 'DELETE FROM ribbons WHERE id = ?', [Number(id)]);
        return NextResponse.json({ message: 'Deleted' });
    } catch (error) {
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    }
}
