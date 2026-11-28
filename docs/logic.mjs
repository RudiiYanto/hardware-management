// Pure functions shared by the browser demos and their runnable checks.
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) { row.push(field); field = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field); if (row.some(value => value.trim())) rows.push(row);
      row = []; field = '';
    } else field += char;
  }
  if (quoted) throw new Error('The CSV contains an unclosed quoted field.');
  row.push(field); if (row.some(value => value.trim())) rows.push(row);
  if (rows.length < 2) throw new Error('Include a header and at least one data row.');
  const headers = rows.shift().map(value => value.trim());
  if (headers.some(header => !header) || new Set(headers).size !== headers.length) throw new Error('Column names must be non-empty and unique.');
  if (rows.some(values => values.length !== headers.length)) throw new Error('Each row must have the same number of columns as the header.');
  return rows.map(values => Object.fromEntries(headers.map((header, i) => [header, values[i].trim()])));
}

export function toCSV(rows, headers = Object.keys(rows[0] || {})) {
  const cell = value => {
    let text = String(value ?? '');
    // Keep spreadsheet software from interpreting visitor-entered content as a formula.
    if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return '\uFEFF' + [headers, ...rows.map(row => headers.map(header => row[header]))].map(row => row.map(cell).join(',')).join('\r\n');
}

export function generateLabels({ project, model, order, prefix, start, quantity }) {
  prefix = String(prefix).trim().toUpperCase();
  order = String(order).trim();
  start = Number(start); quantity = Number(quantity);
  if (!order || order.length > 60 || !/^[A-Z0-9-]{1,16}$/.test(prefix)) throw new Error('Enter a work order and a serial prefix using 1–16 letters, digits, or hyphens.');
  if (!Number.isSafeInteger(start) || start < 1 || start > 999999) throw new Error('Starting serial must be an integer from 1 to 999999.');
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50 || start + quantity - 1 > 999999) throw new Error('Generate 1–50 labels without exceeding serial 999999.');
  return Array.from({ length: quantity }, (_, i) => ({ project, model, order, serial: `${prefix}-${String(start + i).padStart(6, '0')}` }));
}

export function reconcile(parts, loading, line, target = 0) {
  if (!/^[A-Z0-9-]{1,12}$/i.test(line)) throw new Error('Enter a line using 1–12 letters, digits, or hyphens.');
  if (!parts.length || !loading.length) throw new Error('Load both lists before processing.');
  for (const key of ['Part_Number', 'Supplier', 'Substitute']) {
    if (!(key in parts[0])) throw new Error(`Part List requires the ${key} column.`);
  }
  for (const key of ['Part', 'Machine', 'Slot', 'Designators']) {
    if (!(key in loading[0])) throw new Error(`Loading List requires the ${key} column.`);
  }
  if (parts.length > 2000 || loading.length > 2000) throw new Error('The browser demo supports up to 2,000 rows per input.');
  const byPart = new Map();
  for (const part of parts) {
    const key = part.Part_Number.trim().toUpperCase();
    if (!key) throw new Error('Part numbers cannot be empty.');
    if (byPart.has(key)) throw new Error(`Duplicate part number: ${key}.`);
    byPart.set(key, part);
  }
  return loading.map(item => {
    const key = item.Part.trim().toUpperCase();
    if (!key || !/^\d+$/.test(item.Machine) || !/^\d+$/.test(item.Slot)) throw new Error('Loading rows need a part number and numeric Machine and Slot values.');
    const match = byPart.get(key);
    return { Part_Number: item.Part, Substitute: match?.Substitute || '', Supplier_Name: match?.Supplier || '', Line: line.toUpperCase(), Machine: item.Machine, Slot: item.Slot, Part_Location: item.Designators, Qty_In_PCB: String(item.Designators.split(/[,;\s]+/).filter(Boolean).length), Match: match ? 'Matched' : 'Unmatched' };
  }).concat(Array.from({ length: Math.max(0, target - loading.length) }, () => ({ Part_Number: '', Substitute: '', Supplier_Name: '', Line: line.toUpperCase(), Machine: '', Slot: '', Part_Location: '', Qty_In_PCB: '0', Match: 'Padding' })));
}
