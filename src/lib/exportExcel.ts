import ExcelJS from 'exceljs';

interface ExportColumn {
    header: string;
    key: string;
    width?: number;
}

interface ExportOptions {
    title: string;
    filename: string;
    columns: ExportColumn[];
    data: Record<string, any>[];
    statusColumn?: string;
}

export async function exportToExcel({ title, filename, columns, data, statusColumn }: ExportOptions) {
    if (!data.length) return;

    const wb = new ExcelJS.Workbook();
    const safeTitle = title.replace(/[\/\\?*[\]]/g, '-').substring(0, 31);
    const ws = wb.addWorksheet(safeTitle);

    const now = new Date();
    const dateStr = now.toLocaleString('en-US', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const colCount = columns.length + 1; // +1 for No column

    // Row 1: Company Name
    ws.mergeCells(1, 1, 1, colCount);
    const companyCell = ws.getCell('A1');
    companyCell.value = 'PT Giken Precision Indonesia';
    companyCell.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
    companyCell.alignment = { horizontal: 'center', vertical: 'middle' };
    companyCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B2A4A' } };
    ws.getRow(1).height = 35;

    // Row 2: Report Title
    ws.mergeCells(2, 1, 2, colCount);
    const titleCell = ws.getCell('A2');
    titleCell.value = `REPORT ${title.toUpperCase()}`;
    titleCell.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2D4373' } };
    ws.getRow(2).height = 28;

    // Row 3: Date info
    ws.mergeCells(3, 1, 3, colCount);
    const dateCell = ws.getCell('A3');
    dateCell.value = `Print Date: ${dateStr}  |  Total Data: ${data.length} items`;
    dateCell.font = { size: 10, italic: true, color: { argb: 'FF555555' } };
    dateCell.alignment = { horizontal: 'center', vertical: 'middle' };
    dateCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EDF5' } };
    ws.getRow(3).height = 22;

    // Row 4: Spacer
    ws.getRow(4).height = 8;

    // Row 5: Headers
    const headers = ['No', ...columns.map(c => c.header)];
    const headerRow = ws.getRow(5);
    headers.forEach((h, i) => {
        const cell = headerRow.getCell(i + 1);
        cell.value = h;
        cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B5998' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
    });
    headerRow.height = 24;

    // Data rows
    data.forEach((item, idx) => {
        const rowValues = [idx + 1, ...columns.map(c => item[c.key] ?? '-')];
        const row = ws.getRow(6 + idx);
        const isEven = idx % 2 === 0;
        rowValues.forEach((val, i) => {
            const cell = row.getCell(i + 1);
            cell.value = val;
            cell.font = { size: 10 };
            cell.alignment = { horizontal: i === 0 ? 'center' : 'left', vertical: 'middle', wrapText: true };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isEven ? 'FFF7F9FC' : 'FFFFFFFF' } };
            cell.border = {
                top: { style: 'thin', color: { argb: 'FFD0D5DD' } },
                bottom: { style: 'thin', color: { argb: 'FFD0D5DD' } },
                left: { style: 'thin', color: { argb: 'FFD0D5DD' } },
                right: { style: 'thin', color: { argb: 'FFD0D5DD' } }
            };

            // Color code status column
            if (statusColumn && columns[i - 1]?.key === statusColumn) {
                const strVal = String(val);
                let color = 'FF333333';
                if (['Completed', 'Active', 'Excellent', 'Good'].includes(strVal)) color = 'FF059669';
                else if (['Pending', 'Maintenance', 'Fair'].includes(strVal)) color = 'FFD97706';
                else if (['Broken', 'Poor', 'Inactive', 'Disposed', 'Lost'].includes(strVal)) color = 'FFDC2626';
                cell.font = { size: 10, bold: true, color: { argb: color } };
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            }
        });
        row.height = 20;
    });

    // Footer
    const footerRowNum = 6 + data.length + 1;
    ws.mergeCells(footerRowNum, 1, footerRowNum, colCount);
    const footerCell = ws.getCell(`A${footerRowNum}`);
    footerCell.value = `Printed by IT PCBA Hardware Management — ${dateStr}`;
    footerCell.font = { size: 9, italic: true, color: { argb: 'FF888888' } };
    footerCell.alignment = { horizontal: 'right', vertical: 'middle' };

    // Column widths
    ws.columns = [
        { width: 5 }, // No
        ...columns.map(c => ({ width: c.width || 18 }))
    ];

    // Download
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}-${now.toISOString().split('T')[0]}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
}
