import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute, localNow } from '@/lib/database';

export async function GET() {
  try {
    const db = await getDatabase();
    const rows = await queryAll(db,
      `SELECT r.*, c.name as category_name, c.icon as category_icon
       FROM equipment_requests r
       LEFT JOIN categories c ON r.category_id = c.id
       ORDER BY
         CASE r.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 WHEN 'fulfilled' THEN 2 WHEN 'rejected' THEN 3 END,
         CASE r.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 WHEN 'low' THEN 3 END,
         r.created_at DESC`
    );

    const requests = rows.map(r => ({
      ...r,
      data: typeof r.data === 'string' ? JSON.parse(r.data as string) : r.data,
    }));

    return NextResponse.json(requests);
  } catch (error) {
    console.error('GET /api/requests error:', error);
    return NextResponse.json({ error: 'Failed to fetch requests' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDatabase();
    const body = await request.json();
    const { category_id, requester_name, department, priority, reason, data, quantity } = body;

    if (!category_id || !requester_name) {
      return NextResponse.json({ error: 'Category and requester name are required' }, { status: 400 });
    }

    // Generate request number: REQ-YYYYMMDD-XXX
    const today = new Date();
    const dateStr = today.getFullYear().toString() +
      String(today.getMonth() + 1).padStart(2, '0') +
      String(today.getDate()).padStart(2, '0');

    const lastReq = await queryAll(db,
      `SELECT request_number FROM equipment_requests WHERE request_number LIKE ? ORDER BY id DESC LIMIT 1`,
      [`REQ-${dateStr}-%`]
    );

    let seq = 1;
    if (lastReq.length > 0) {
      const lastNum = (lastReq[0].request_number as string).split('-').pop();
      seq = parseInt(lastNum || '0', 10) + 1;
    }

    const requestNumber = `REQ-${dateStr}-${String(seq).padStart(3, '0')}`;

    const id = await execute(db,
      `INSERT INTO equipment_requests (request_number, category_id, requester_name, department, priority, reason, data, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [requestNumber, category_id, requester_name, department || '', priority || 'normal', reason || '', JSON.stringify(data || {}), quantity || 1]
    );

    // Log activity
    try {
      await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['create', 'request', id as number, requestNumber, JSON.stringify({ requester: requester_name, priority: priority || 'normal' }), requester_name, localNow()]
      );
    } catch (e) { /* ignore */ }

    return NextResponse.json({ id, request_number: requestNumber }, { status: 201 });
  } catch (error) {
    console.error('POST /api/requests error:', error);
    return NextResponse.json({ error: 'Failed to create request' }, { status: 500 });
  }
}
