import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne, execute, localNow, localToday } from '@/lib/database';
import { Pool } from 'mysql2/promise';

export const dynamic = 'force-dynamic';

// Generate notifications based on current system state
async function generateNotifications(db: Pool) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // 1. Maintenance overdue
  const overdueSchedules = await queryAll(db,
    `SELECT ms.id, ms.task_name, ms.scheduled_date, ms.department,
            h.asset_number, c.name as category_name
     FROM maintenance_schedules ms
     LEFT JOIN hardware_items h ON ms.hardware_id = h.id
     LEFT JOIN categories c ON h.category_id = c.id
     WHERE ms.status = 'pending' AND ms.scheduled_date < ?`, [today]
  );

  for (const s of overdueSchedules) {
    const exists = await queryOne(db,
      `SELECT id FROM notifications WHERE type = 'maintenance_overdue' AND entity_type = 'schedule' AND entity_id = ?`,
      [s.id as number]
    );
    if (!exists) {
      await execute(db,
        `INSERT INTO notifications (type, title, message, entity_type, entity_id, priority, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['maintenance_overdue', 'Maintenance Overdue',
         `${s.task_name} for ${s.asset_number || s.department || 'Unknown'} was due on ${s.scheduled_date}`,
         'schedule', s.id as number, 'high', localNow()]
      );
    }
  }

  // 2. Upcoming maintenance (within 3 days)
  const upcoming = new Date(now.getTime() + 3 * 86400000);
  const upcomingDate = `${upcoming.getFullYear()}-${String(upcoming.getMonth() + 1).padStart(2, '0')}-${String(upcoming.getDate()).padStart(2, '0')}`;
  const upcomingSchedules = await queryAll(db,
    `SELECT ms.id, ms.task_name, ms.scheduled_date, ms.department,
            h.asset_number, c.name as category_name
     FROM maintenance_schedules ms
     LEFT JOIN hardware_items h ON ms.hardware_id = h.id
     LEFT JOIN categories c ON h.category_id = c.id
     WHERE ms.status = 'pending' AND ms.scheduled_date >= ? AND ms.scheduled_date <= ?`, [today, upcomingDate]
  );

  for (const s of upcomingSchedules) {
    const exists = await queryOne(db,
      `SELECT id FROM notifications WHERE type = 'maintenance_upcoming' AND entity_type = 'schedule' AND entity_id = ?`,
      [s.id as number]
    );
    if (!exists) {
      await execute(db,
        `INSERT INTO notifications (type, title, message, entity_type, entity_id, priority, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['maintenance_upcoming', 'Upcoming Maintenance',
         `${s.task_name} for ${s.asset_number || s.department || 'Unknown'} is due on ${s.scheduled_date}`,
         'schedule', s.id as number, 'normal', localNow()]
      );
    }
  }

  // 3. Pending equipment requests
  const pendingRequests = await queryAll(db,
    `SELECT er.id, er.request_number, er.requester_name, er.created_at
     FROM equipment_requests er
     WHERE er.status = 'pending'`
  );

  for (const r of pendingRequests) {
    const exists = await queryOne(db,
      `SELECT id FROM notifications WHERE type = 'request_pending' AND entity_type = 'request' AND entity_id = ?`,
      [r.id as number]
    );
    if (!exists) {
      await execute(db,
        `INSERT INTO notifications (type, title, message, entity_type, entity_id, priority, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['request_pending', 'New Equipment Request',
         `${r.requester_name} submitted request ${r.request_number}`,
         'request', r.id as number, 'normal', localNow()]
      );
    }
  }

  // 4. Hardware with poor/broken condition
  const poorHardware = await queryAll(db,
    `SELECT h.id, h.asset_number, h.\`condition\`, c.name as category_name
     FROM hardware_items h
     JOIN categories c ON h.category_id = c.id
     WHERE h.\`condition\` IN ('poor', 'broken') AND h.status = 'active'`
  );

  for (const h of poorHardware) {
    const exists = await queryOne(db,
      `SELECT id FROM notifications WHERE type = 'hardware_condition' AND entity_type = 'hardware' AND entity_id = ?`,
      [h.id as number]
    );
    if (!exists) {
      await execute(db,
        `INSERT INTO notifications (type, title, message, entity_type, entity_id, priority, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['hardware_condition', 'Hardware Needs Attention',
         `${h.asset_number} (${h.category_name}) is in ${h.condition} condition`,
         'hardware', h.id as number, h.condition === 'broken' ? 'urgent' : 'high', localNow()]
      );
    }
  }

  // 5. Hardware in repair/maintenance for >= 1 day (overdue repair)
  const maintenanceItems = await queryAll(db,
    `SELECT h.id, h.asset_number, h.data, h.updated_at, c.name as category_name
     FROM hardware_items h
     JOIN categories c ON h.category_id = c.id
     WHERE h.status = 'maintenance'`
  );

  for (const item of maintenanceItems) {
    try {
      const itemData = typeof item.data === 'string' ? JSON.parse(item.data as string) : (item.data || {});
      const startStr = (itemData as Record<string, unknown>).maintenance_start_date || item.updated_at as string;
      const startDate = new Date(startStr as string);
      
      // Compare calendar dates
      const dayNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const dayStart = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
      const diffDays = Math.floor((dayNow.getTime() - dayStart.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays >= 1) {
        const exists = await queryOne(db,
          `SELECT id FROM notifications WHERE type = 'repair_overdue' AND entity_type = 'hardware' AND entity_id = ?`,
          [item.id as number]
        );
        if (!exists) {
          await execute(db,
            `INSERT INTO notifications (type, title, message, entity_type, entity_id, priority, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ['repair_overdue', 'Hardware Repair Overdue',
             `${item.asset_number} (${item.category_name}) has been in repair for ${diffDays} day${diffDays > 1 ? 's' : ''}`,
             'hardware', item.id as number, diffDays >= 7 ? 'urgent' : 'high', localNow()]
          );
        }
      }
    } catch (e) { /* skip parse errors */ }
  }
}

export async function GET(request: NextRequest) {
  try {
    const db = await getDatabase();
    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get('unread') === 'true';
    const limit = parseInt(searchParams.get('limit') || '50');

    // Auto-cleanup: delete notifications from previous days
    try {
      await execute(db, `DELETE FROM notifications WHERE DATE(created_at) < ?`, [localToday()]);
    } catch (e) { console.error('Notification cleanup error:', e); }

    // Auto-generate notifications
    await generateNotifications(db);

    let sql = 'SELECT * FROM notifications';
    const params: any[] = [];

    if (unreadOnly) {
      sql += ' WHERE is_read = 0';
    }

    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);

    const rows = await queryAll(db, sql, params);
    const unreadCountRow = await queryOne(db, 'SELECT COUNT(*) as count FROM notifications WHERE is_read = 0');
    const unreadCount = (unreadCountRow?.count as number) || 0;

    return NextResponse.json({ notifications: rows, unreadCount });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const db = await getDatabase();
    const { id, markAllRead } = await request.json();

    if (markAllRead) {
      await execute(db, 'UPDATE notifications SET is_read = 1');
    } else if (id) {
      await execute(db, 'UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const db = await getDatabase();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (id) {
      await execute(db, 'DELETE FROM notifications WHERE id = ?', [parseInt(id)]);
    } else {
      await execute(db, 'DELETE FROM notifications WHERE is_read = 1');
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
