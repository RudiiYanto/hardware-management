import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryOne, execute, localNow } from '@/lib/database';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const db = await getDatabase();
    const { id } = await params;
    const body = await request.json();
    const { status, admin_notes, requester_name, department, priority, reason, data, quantity } = body;

    const existing = await queryOne(db, 'SELECT * FROM equipment_requests WHERE id = ?', [parseInt(id)]);

    // If only updating status (approve/reject)
    if (status && !requester_name) {
      await execute(db,
        `UPDATE equipment_requests SET status = ?, admin_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [status, admin_notes || '', parseInt(id)]
      );

      // Log activity
      try {
        const action = status === 'approved' ? 'approve' : status === 'rejected' ? 'reject' : status === 'fulfilled' ? 'fulfill' : 'status_change';
        const reqNum = existing ? existing.request_number as string : `Request #${id}`;
        await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
          [action, 'request', parseInt(id), reqNum, JSON.stringify({ status, previous: existing?.status || 'unknown' }), localNow()]
        );
      } catch (e) { /* ignore */ }

      return NextResponse.json({ success: true });
    }

    // Full update
    await execute(db,
      `UPDATE equipment_requests SET requester_name = ?, department = ?, priority = ?, reason = ?, data = ?, quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [requester_name, department || '', priority || 'normal', reason || '', JSON.stringify(data || {}), quantity || 1, parseInt(id)]
    );

    // Log activity
    try {
      const reqNum = existing ? existing.request_number as string : `Request #${id}`;
      await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['update', 'request', parseInt(id), reqNum, JSON.stringify({ requester: requester_name }), requester_name, localNow()]
      );
    } catch (e) { /* ignore */ }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PUT /api/requests/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update request' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const db = await getDatabase();
    const { id } = await params;

    const existing = await queryOne(db, 'SELECT * FROM equipment_requests WHERE id = ?', [parseInt(id)]);

    await execute(db, `DELETE FROM equipment_requests WHERE id = ?`, [parseInt(id)]);

    // Log activity
    try {
      const reqNum = existing ? existing.request_number as string : `Request #${id}`;
      await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        ['delete', 'request', parseInt(id), reqNum, JSON.stringify({ requester: existing?.requester_name || '' }), localNow()]
      );
    } catch (e) { /* ignore */ }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/requests/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete request' }, { status: 500 });
  }
}
