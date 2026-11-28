import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute, localNow, localToday } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const db = await getDatabase();
    const { searchParams } = new URL(request.url);

    // Auto-cleanup: delete activity logs from previous days
    try {
      await execute(db, `DELETE FROM activity_logs WHERE DATE(created_at) < ?`, [localToday()]);
    } catch (e) { console.error('Activity cleanup error:', e); }

    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');
    const action = searchParams.get('action');
    const entityType = searchParams.get('entity_type');
    const search = searchParams.get('search');

    let sql = 'SELECT * FROM activity_logs WHERE 1=1';
    const params: any[] = [];

    if (action && action !== 'all') {
      sql += ' AND action = ?';
      params.push(action);
    }
    if (entityType && entityType !== 'all') {
      sql += ' AND entity_type = ?';
      params.push(entityType);
    }
    if (search) {
      sql += ' AND (entity_name LIKE ? OR user_name LIKE ? OR details LIKE ? OR action LIKE ? OR entity_type LIKE ?)';
      const s = `%${search.replace(/\s+/g, '%')}%`;
      params.push(s, s, s, s, s);
    }

    const countSql = sql.replace('SELECT *', 'SELECT COUNT(*) as count');
    const countRow = await queryOne(db, countSql, params);
    const total = (countRow?.count as number) || 0;

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const rows = await queryAll(db, sql, params);
    const logs = rows.map(r => ({
      ...r,
      details: typeof r.details === 'string' ? JSON.parse(r.details as string) : r.details,
    }));

    return NextResponse.json({ logs, total, limit, offset });
  } catch (error) {
    console.error('Error fetching activity logs:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDatabase();
    const { action, entity_type, entity_id, entity_name, details, user_name } = await request.json();

    await execute(db, `INSERT INTO activity_logs (action, entity_type, entity_id, entity_name, details, user_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [action, entity_type, entity_id || null, entity_name || '', JSON.stringify(details || {}), user_name || 'System', localNow()]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error creating activity log:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const db = await getDatabase();
    await execute(db, 'DELETE FROM activity_logs');
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
