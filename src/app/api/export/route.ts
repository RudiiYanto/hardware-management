import { NextRequest, NextResponse } from 'next/server';
import { getDatabase, queryAll } from '@/lib/database';
import ExcelJS from 'exceljs';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const db = await getDatabase();
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') || 'excel';
    const categoryId = searchParams.get('category_id');
    const department = searchParams.get('department');
    const status = searchParams.get('status');

    // Build query
    let sql = `SELECT h.*, c.name as category_name, c.icon as category_icon, c.fields as category_fields
               FROM hardware_items h
               JOIN categories c ON h.category_id = c.id WHERE 1=1`;
    const params: any[] = [];

    if (categoryId && categoryId !== 'all') {
      sql += ' AND h.category_id = ?';
      params.push(parseInt(categoryId));
    }
    if (department && department !== 'all') {
      sql += " AND JSON_UNQUOTE(JSON_EXTRACT(h.data, '$.department')) = ?";
      params.push(department);
    }
    if (status && status !== 'all') {
      sql += ' AND h.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY h.created_at DESC';
    const rows = await queryAll(db, sql, params);

    // Get all categories for field mapping
    const categories = await queryAll(db, 'SELECT * FROM categories');
    const categoryMap = new Map<number, { name: string; fields: { key: string; label: string }[] }>();
    for (const cat of categories) {
      categoryMap.set(cat.id as number, {
        name: cat.name as string,
        fields: typeof cat.fields === 'string' ? JSON.parse(cat.fields as string) : cat.fields as { key: string; label: string }[]
      });
    }

    if (format === 'csv') {
      return generateCSV(rows, categoryMap);
    } else {
      return await generateExcel(rows, categoryMap);
    }
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ error: 'Export failed' }, { status: 500 });
  }
}

function generateCSV(rows: Record<string, unknown>[], categoryMap: Map<number, { name: string; fields: { key: string; label: string }[] }>): NextResponse {
  // Collect all unique field keys across all items
  const allFieldKeys = new Set<string>();
  const allFieldLabels = new Map<string, string>();

  for (const row of rows) {
    const data = typeof row.data === 'string' ? JSON.parse(row.data as string) : row.data as Record<string, unknown>;
    const cat = categoryMap.get(row.category_id as number);
    for (const key of Object.keys(data)) {
      allFieldKeys.add(key);
      if (cat) {
        const fieldDef = cat.fields.find(f => f.key === key);
        if (fieldDef) allFieldLabels.set(key, fieldDef.label);
      }
    }
  }

  const fieldKeysArr = Array.from(allFieldKeys);
  const headers = ['Asset Number', 'Category', 'Status', 'Condition', 'Created', 'Updated', ...fieldKeysArr.map(k => allFieldLabels.get(k) || k)];

  const csvRows = [headers.join(',')];
  for (const row of rows) {
    const data = typeof row.data === 'string' ? JSON.parse(row.data as string) : row.data as Record<string, unknown>;
    const values = [
      `"${row.asset_number}"`,
      `"${row.category_name}"`,
      `"${row.status}"`,
      `"${row.condition}"`,
      `"${row.created_at}"`,
      `"${row.updated_at}"`,
      ...fieldKeysArr.map(k => `"${data[k] || ''}"`)
    ];
    csvRows.push(values.join(','));
  }

  const csv = csvRows.join('\n');
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="hardware_export_${new Date().toISOString().split('T')[0]}.csv"`,
    }
  });
}

async function generateExcel(rows: Record<string, unknown>[], categoryMap: Map<number, { name: string; fields: { key: string; label: string }[] }>): Promise<NextResponse> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'IT PCBA Asset Management';
  workbook.created = new Date();

  // Group by category
  const grouped = new Map<string, Record<string, unknown>[]>();
  for (const row of rows) {
    const catName = row.category_name as string;
    if (!grouped.has(catName)) grouped.set(catName, []);
    grouped.get(catName)!.push(row);
  }

  // Summary sheet
  const summary = workbook.addWorksheet('Summary');
  summary.columns = [
    { header: 'Category', key: 'category', width: 25 },
    { header: 'Total Items', key: 'total', width: 15 },
    { header: 'Active', key: 'active', width: 12 },
    { header: 'Maintenance', key: 'maintenance', width: 15 },
    { header: 'Disposed', key: 'disposed', width: 12 },
  ];

  // Style header
  summary.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '2563EB' } };
    cell.font = { bold: true, color: { argb: 'FFFFFF' }, size: 11 };
    cell.alignment = { horizontal: 'center' };
    cell.border = { bottom: { style: 'thin', color: { argb: '333333' } } };
  });

  for (const [catName, items] of grouped) {
    summary.addRow({
      category: catName,
      total: items.length,
      active: items.filter(i => i.status === 'active').length,
      maintenance: items.filter(i => i.status === 'maintenance').length,
      disposed: items.filter(i => i.status === 'disposed').length,
    });
  }

  summary.addRow({});
  summary.addRow({ category: 'TOTAL', total: rows.length,
    active: rows.filter(i => i.status === 'active').length,
    maintenance: rows.filter(i => i.status === 'maintenance').length,
    disposed: rows.filter(i => i.status === 'disposed').length });
  const totalRow = summary.lastRow!;
  totalRow.eachCell(cell => { cell.font = { bold: true, size: 11 }; });

  // Per-category sheets
  for (const [catName, items] of grouped) {
    const catId = items[0].category_id as number;
    const cat = categoryMap.get(catId);
    const fields = cat?.fields || [];

    const sheetName = catName.substring(0, 31).replace(/[\/\\*\[\]:?]/g, '');
    const sheet = workbook.addWorksheet(sheetName);

    const columns: ExcelJS.Column[] = [
      { header: 'No', key: 'no', width: 6 } as ExcelJS.Column,
      { header: 'Asset Number', key: 'asset_number', width: 20 } as ExcelJS.Column,
      { header: 'Status', key: 'status', width: 14 } as ExcelJS.Column,
      { header: 'Condition', key: 'condition', width: 14 } as ExcelJS.Column,
      ...fields.map(f => ({ header: f.label, key: f.key, width: 20 } as ExcelJS.Column)),
      { header: 'Created', key: 'created_at', width: 20 } as ExcelJS.Column,
      { header: 'Updated', key: 'updated_at', width: 20 } as ExcelJS.Column,
    ];
    sheet.columns = columns;

    // Style header
    sheet.getRow(1).eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '1E293B' } };
      cell.font = { bold: true, color: { argb: 'FFFFFF' }, size: 10 };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    items.forEach((item, idx) => {
      const data = typeof item.data === 'string' ? JSON.parse(item.data as string) : item.data as Record<string, unknown>;
      const rowData: Record<string, unknown> = {
        no: idx + 1,
        asset_number: item.asset_number,
        status: (item.status as string).charAt(0).toUpperCase() + (item.status as string).slice(1),
        condition: (item.condition as string).charAt(0).toUpperCase() + (item.condition as string).slice(1),
        created_at: new Date(item.created_at as string).toLocaleDateString(),
        updated_at: new Date(item.updated_at as string).toLocaleDateString(),
      };
      for (const f of fields) {
        rowData[f.key] = data[f.key] || '';
      }
      const row = sheet.addRow(rowData);

      // Alternate row color
      if (idx % 2 === 0) {
        row.eachCell(cell => {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
        });
      }

      // Status color
      const statusCell = row.getCell('status');
      const statusColors: Record<string, string> = { Active: '22C55E', Maintenance: 'EAB308', Disposed: 'EF4444', Inactive: '6B7280', Lost: 'EC4899' };
      statusCell.font = { color: { argb: statusColors[(statusCell.value as string)] || '000000' }, bold: true, size: 10 };
    });

    // Auto-filter
    sheet.autoFilter = { from: 'A1', to: `${String.fromCharCode(65 + columns.length - 1)}1` };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="hardware_export_${new Date().toISOString().split('T')[0]}.xlsx"`,
    }
  });
}
