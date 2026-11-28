import { NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = await getDatabase();

    // 1. Monthly trend (last 12 months) — MySQL syntax
    const monthlyTrend = await queryAll(db, `
      SELECT DATE_FORMAT(created_at, '%Y-%m') as month, COUNT(*) as count
      FROM hardware_items
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
      GROUP BY month ORDER BY month ASC
    `) as { month: string; count: number }[];

    // 2. Department distribution
    const departmentStats = await queryAll(db, `
      SELECT JSON_UNQUOTE(JSON_EXTRACT(data, '$.department')) as department, 
             COUNT(*) as total,
             SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
             SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) as maintenance,
             SUM(CASE WHEN status = 'disposed' THEN 1 ELSE 0 END) as disposed
      FROM hardware_items
      WHERE JSON_EXTRACT(data, '$.department') IS NOT NULL AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.department')) != ''
      GROUP BY department ORDER BY total DESC
    `) as { department: string; total: number; active: number; maintenance: number; disposed: number }[];

    // 3. Category distribution with status breakdown
    const categoryBreakdown = await queryAll(db, `
      SELECT c.name, c.icon, COUNT(h.id) as total,
             SUM(CASE WHEN h.status = 'active' THEN 1 ELSE 0 END) as active,
             SUM(CASE WHEN h.status = 'maintenance' THEN 1 ELSE 0 END) as maintenance,
             SUM(CASE WHEN h.status = 'disposed' THEN 1 ELSE 0 END) as disposed,
             SUM(CASE WHEN h.status = 'inactive' THEN 1 ELSE 0 END) as inactive
      FROM categories c
      LEFT JOIN hardware_items h ON c.id = h.category_id
      GROUP BY c.id, c.name, c.icon ORDER BY total DESC
    `) as { name: string; icon: string; total: number; active: number; maintenance: number; disposed: number; inactive: number }[];

    // 4. Hardware aging (age distribution) — MySQL syntax
    const agingReport = await queryAll(db, `
      SELECT 
        CASE
          WHEN DATEDIFF(NOW(), created_at) <= 90 THEN '0-3 months'
          WHEN DATEDIFF(NOW(), created_at) <= 180 THEN '3-6 months'
          WHEN DATEDIFF(NOW(), created_at) <= 365 THEN '6-12 months'
          WHEN DATEDIFF(NOW(), created_at) <= 730 THEN '1-2 years'
          ELSE '2+ years'
        END as age_group,
        COUNT(*) as count
      FROM hardware_items
      GROUP BY age_group
      ORDER BY MIN(DATEDIFF(NOW(), created_at)) ASC
    `) as { age_group: string; count: number }[];

    // 5. Condition overview
    const conditionOverview = await queryAll(db, `
      SELECT \`condition\`, COUNT(*) as count FROM hardware_items GROUP BY \`condition\`
    `) as { condition: string; count: number }[];

    // 6. Maintenance stats — MySQL syntax
    const maintenanceStats = {
      total: ((await queryOne(db, 'SELECT COUNT(*) as count FROM maintenance_schedules')) as { count: number }).count,
      pending: ((await queryOne(db, "SELECT COUNT(*) as count FROM maintenance_schedules WHERE status = 'pending'")) as { count: number }).count,
      completed: ((await queryOne(db, "SELECT COUNT(*) as count FROM maintenance_schedules WHERE status = 'completed'")) as { count: number }).count,
      overdue: ((await queryOne(db, "SELECT COUNT(*) as count FROM maintenance_schedules WHERE status = 'pending' AND scheduled_date < CURDATE()")) as { count: number }).count,
    };

    // 7. Request stats
    const requestStats = {
      total: ((await queryOne(db, 'SELECT COUNT(*) as count FROM equipment_requests')) as { count: number }).count,
      pending: ((await queryOne(db, "SELECT COUNT(*) as count FROM equipment_requests WHERE status = 'pending'")) as { count: number }).count,
      approved: ((await queryOne(db, "SELECT COUNT(*) as count FROM equipment_requests WHERE status = 'approved'")) as { count: number }).count,
      rejected: ((await queryOne(db, "SELECT COUNT(*) as count FROM equipment_requests WHERE status = 'rejected'")) as { count: number }).count,
      fulfilled: ((await queryOne(db, "SELECT COUNT(*) as count FROM equipment_requests WHERE status = 'fulfilled'")) as { count: number }).count,
    };

    // 8. Top assets by department
    const topDepartments = await queryAll(db, `
      SELECT JSON_UNQUOTE(JSON_EXTRACT(data, '$.department')) as department, COUNT(*) as count
      FROM hardware_items
      WHERE JSON_EXTRACT(data, '$.department') IS NOT NULL AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.department')) != ''
      GROUP BY department ORDER BY count DESC LIMIT 10
    `) as { department: string; count: number }[];

    // 9. Overall summary
    const totalItems = ((await queryOne(db, 'SELECT COUNT(*) as count FROM hardware_items')) as { count: number }).count;
    const totalCategories = ((await queryOne(db, 'SELECT COUNT(*) as count FROM categories')) as { count: number }).count;
    const totalDepartments = topDepartments.length;

    return NextResponse.json({
      monthlyTrend,
      departmentStats,
      categoryBreakdown,
      agingReport,
      conditionOverview,
      maintenanceStats,
      requestStats,
      topDepartments,
      summary: { totalItems, totalCategories, totalDepartments },
    });
  } catch (error) {
    console.error('Error fetching reports:', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
