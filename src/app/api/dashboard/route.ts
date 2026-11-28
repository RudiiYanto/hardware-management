import { NextResponse } from 'next/server';
import { getDatabase, queryAll, queryOne } from '@/lib/database';

export const dynamic = 'force-dynamic';
import { DashboardStats, HardwareItem } from '@/lib/types';

export async function GET() {
  try {
    const db = await getDatabase();

    const totalHardware = ((await queryOne(db, 'SELECT COUNT(*) as count FROM hardware_items')) as { count: number }).count;
    const totalCategories = ((await queryOne(db, 'SELECT COUNT(*) as count FROM categories')) as { count: number }).count;
    const activeItems = ((await queryOne(db, "SELECT COUNT(*) as count FROM hardware_items WHERE status = 'active'")) as { count: number }).count;
    const maintenanceItems = ((await queryOne(db, "SELECT COUNT(*) as count FROM hardware_items WHERE status = 'maintenance'")) as { count: number }).count;
    const disposedItems = ((await queryOne(db, "SELECT COUNT(*) as count FROM hardware_items WHERE status = 'disposed'")) as { count: number }).count;

    const categoryCounts = await queryAll(db, `
      SELECT c.name, c.slug, c.icon, COUNT(h.id) as count
      FROM categories c
      LEFT JOIN hardware_items h ON c.id = h.category_id
      GROUP BY c.id, c.name, c.slug, c.icon
      ORDER BY count DESC
    `) as { name: string; slug: string; icon: string; count: number }[];

    const recentRows = await queryAll(db, `
      SELECT h.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon
      FROM hardware_items h
      JOIN categories c ON h.category_id = c.id
      ORDER BY h.updated_at DESC
      LIMIT 10
    `);

    const statusDistribution = await queryAll(db, `
      SELECT status, COUNT(*) as count FROM hardware_items GROUP BY status
    `) as { status: string; count: number }[];

    const conditionDistribution = await queryAll(db, `
      SELECT \`condition\`, COUNT(*) as count FROM hardware_items GROUP BY \`condition\`
    `) as { condition: string; count: number }[];

    const recentItems: HardwareItem[] = recentRows.map(row => {
      let parsedData = row.data;
      if (typeof parsedData === 'string') {
        try { parsedData = JSON.parse(parsedData); } catch { parsedData = {}; }
      }
      return {
        id: row.id as number,
        category_id: row.category_id as number,
        asset_number: row.asset_number as string,
        data: parsedData as Record<string, string | number>,
        status: row.status as HardwareItem['status'],
        condition: row.condition as HardwareItem['condition'],
        created_at: row.created_at as string,
        updated_at: row.updated_at as string,
        category_name: row.category_name as string,
        category_slug: row.category_slug as string,
        category_icon: row.category_icon as string,
      };
    });

    const stats: DashboardStats = {
      totalHardware,
      totalCategories,
      activeItems,
      maintenanceItems,
      disposedItems,
      categoryCounts,
      recentItems,
      statusDistribution,
      conditionDistribution,
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return NextResponse.json({ error: 'Failed to fetch dashboard stats', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
