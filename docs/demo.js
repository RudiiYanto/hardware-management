import { parseCSV, toCSV, generateLabels, reconcile } from './logic.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const descriptions = {
  email: { title: 'Email Workspace', kicker: 'GIKEN CLOUD / EMAIL & COMMUNICATION', description: 'Your inbox, a little more organized.', disclosure: 'Fictional inbox. Sending is simulated inside this demo; no email is delivered and no email account is connected.' },
  hardware: { title: 'Hardware Management', kicker: 'INVENTORY / MAINTENANCE / REQUESTS', description: 'Every asset. Every repair. One clear view.', disclosure: 'Fictional inventory and requests. Changes stay in this page and are cleared when you refresh or reset. No production database is connected.' },
  labels: { title: 'Label System', kicker: 'MULTI-PROJECT LABEL PRINTING', description: 'From a work order to a traceable label.', disclosure: 'Fictional projects and serial numbers. Preview, reprint, and export demonstrate the workflow; these are not production label templates or serial allocations. Print uses the browser, not a TSC printer integration.' },
  refill: { title: 'Material Refill Automation', kicker: 'MATCH / VALIDATE / EXPORT', description: 'Turn loading lists into a clear material refill plan.', disclosure: 'A simplified browser demonstration using sample CSVs. The original Windows app reads XLSX part lists and produces production-specific CSV formats; this demo demonstrates part-number matching and exports a preview schema.' }
};
const requested = new URLSearchParams(location.search).get('app');
const defaultApp = document.body.dataset.defaultApp;
const app = Object.hasOwn(descriptions, requested) ? requested : (Object.hasOwn(descriptions, defaultApp) ? defaultApp : 'email');
const config = descriptions[app];
document.title = `${config.title} Demo — Rudi Yanto`;
document.getElementById('app-title').replaceChildren(document.createTextNode(config.title), Object.assign(document.createElement('span'), { textContent: '.' }));
document.getElementById('app-kicker').textContent = config.kicker;
document.getElementById('app-description').textContent = config.description;
document.getElementById('demo-disclosure').textContent = config.disclosure;
document.querySelector(`[data-app="${app}"]`).setAttribute('aria-current', 'page');

const workspace = document.getElementById('workspace');
const editor = document.getElementById('editor');
const editorBody = document.getElementById('editor-body');
let toastTimer;
function toast(message) {
  const element = document.getElementById('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 3500);
}
function openEditor(title, html) {
  document.getElementById('editor-title').textContent = title;
  editorBody.innerHTML = html;
  editor.showModal();
}
document.getElementById('close-editor').addEventListener('click', () => editor.close());
editor.addEventListener('click', event => {
  const bounds = editor.getBoundingClientRect();
  if (event.target === editor && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) editor.close();
});
function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const button = (action, text, extra = '', style = 'secondary') => `<button class="${style}" data-action="${action}" ${extra}>${text}</button>`;
const pill = value => `<span class="pill ${escape(value)}">${escape(value)}</span>`;
const field = (label, name, value = '', type = 'text', extra = '') => `<label class="field">${label}<input name="${name}" value="${escape(value)}" type="${type}" ${extra}></label>`;
const select = (label, name, options, selected, extra = '') => `<label class="field">${label}<select name="${name}" ${extra}>${options.map(value => `<option ${selected === value ? 'selected' : ''}>${escape(value)}</option>`).join('')}</select></label>`;
function shell(brand, items, content, primary = '') {
  workspace.innerHTML = `<div class="app-layout"><aside class="sidebar"><div class="app-brand">${brand}</div>${primary}${items.map(([action, label, active, count]) => `<button data-action="${action}" ${active ? 'aria-current="page"' : ''}>${label}${count === undefined ? '' : `<small>${count}</small>`}</button>`).join('')}<p class="sidebar-note">PORTFOLIO EDITION<br>Fictional data. Real interaction.<br>Explore without signing in.</p></aside><div class="app-content">${content}</div></div>`;
}
function table(headers, rows) {
  return `<div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(text => `<th>${text}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${headers.length}" class="empty">No results found.</td></tr>`}</tbody></table></div>`;
}
const sampleParts = 'Part_Number,Supplier,Substitute\nDEMO-R10,Example Components,DEMO-R10-ALT\nDEMO-C22,Sample Electronics,DEMO-C22-ALT\nDEMO-U01,Example Semiconductor,\n';
const sampleLoading = 'Part,Machine,Slot,Designators\nDEMO-R10,1,12,"R1, R2, R3"\nDEMO-C22,1,15,"C1, C2"\nDEMO-U01,2,7,U1\nDEMO-X99,2,9,J1\n';
function initialState() {
  return {
    mailFolder: 'inbox', mailQuery: '', selectedMail: 1,
    messages: [
      { id: 1, folder: 'inbox', name: 'Alex Morgan', address: 'alex@example.com', subject: 'Welcome to the Email Workspace', body: 'Hi there,\n\nWelcome to this interactive portfolio demo. Open a message, search the inbox, or try composing a new email.\n\nEverything here uses fictional data. The Send button simulates delivery inside this page, so you can explore the workflow without connecting an email account.\n\nBest,\nAlex', time: '09:42', unread: true, starred: false },
      { id: 2, folder: 'inbox', name: 'Production Team', address: 'production@example.com', subject: 'Weekly production planning', body: 'Hello,\n\nThe sample production plan is ready for review. Please confirm the work orders and line allocation before the next shift.\n\nYou can star this email to find it in the Starred folder.\n\nThank you,\nProduction Team', time: '08:30', unread: true, starred: true },
      { id: 3, folder: 'inbox', name: 'Jordan Lee', address: 'jordan@example.com', subject: 'Hardware maintenance reminder', body: 'Hi,\n\nThe scheduled maintenance for the demo label printer is due this week. The Hardware Management demo shows how equipment can be moved into maintenance and restored to active service.\n\nRegards,\nJordan', time: 'Yesterday', unread: false, starred: false },
      { id: 4, folder: 'inbox', name: 'Quality Team', address: 'quality@example.com', subject: 'Label verification checklist', body: 'Hello,\n\nBefore printing, verify the project, model, work order, and serial range. The Label System demo provides a simplified preview of this workflow.\n\nQuality Team', time: 'Yesterday', unread: false, starred: false },
      { id: 5, folder: 'drafts', name: 'You', address: 'planning@example.com', subject: 'Refill list review', body: 'Hi team,\n\nPlease review the sample material refill list before the next shift.\n\nThanks!', time: 'Draft', unread: false, starred: false }
    ],
    hardwareView: 'inventory', hardwareQuery: '', hardwareStatus: 'all',
    assets: [
      { id: 1, asset: 'DEMO-PC-001', name: 'Engineering workstation', category: 'Desktop PC', department: 'Engineering', status: 'active', condition: 'good' },
      { id: 2, asset: 'DEMO-LT-002', name: 'Operations laptop', category: 'Laptop', department: 'Operations', status: 'active', condition: 'excellent' },
      { id: 3, asset: 'DEMO-PR-003', name: 'Production label printer', category: 'Printer', department: 'Production', status: 'maintenance', condition: 'fair' },
      { id: 4, asset: 'DEMO-NW-004', name: 'Office network switch', category: 'Network', department: 'IT', status: 'active', condition: 'good' },
      { id: 5, asset: 'DEMO-LT-005', name: 'Spare training laptop', category: 'Laptop', department: 'Training', status: 'inactive', condition: 'good' }
    ],
    requests: [{ id: 1, name: 'Taylor Sample', department: 'Production', item: 'Label printer', quantity: 1, reason: 'Sample request for an additional production station.', status: 'pending' }],
    activity: ['Sample workspace initialized.'],
    labelView: 'generate', labels: [], labelHistory: [], labelNext: 1,
    labelSettings: { project: 'Demo Power Systems', model: 'Sample control board', order: 'DEMO-WO-001', prefix: 'DEMO', start: 1, quantity: 6 },
    parts: parseCSV(sampleParts), loading: parseCSV(sampleLoading), partFilename: 'Sample part list', loadingFilename: 'Sample loading list', refillRows: [], refillSettings: { line: 'L23', rows: 'Original rows' }
  };
}
let state = initialState();
function render() {
  if (app === 'email') renderMail();
  else if (app === 'hardware') renderHardware();
  else if (app === 'labels') renderLabels();
  else renderRefill();
}
document.getElementById('reset-demo').addEventListener('click', () => { state = initialState(); render(); toast('Sample data restored for this demo.'); });

// EMAIL: in-memory messages only; no account, SMTP, or external requests.
function filteredMessages() {
  return state.messages.filter(message => (state.mailFolder === 'starred' ? message.starred && message.folder !== 'trash' : message.folder === state.mailFolder) && `${message.name} ${message.subject} ${message.body}`.toLowerCase().includes(state.mailQuery.toLowerCase()));
}
function renderMail() {
  const folders = [['inbox', 'Inbox'], ['starred', 'Starred'], ['sent', 'Sent'], ['drafts', 'Drafts'], ['archive', 'Archive'], ['trash', 'Trash']];
  shell('Giken<span>Cloud</span>', folders.map(([key, text]) => [`mail-folder:${key}`, text, state.mailFolder === key, state.messages.filter(message => key === 'starred' ? message.starred && message.folder !== 'trash' : message.folder === key).length]), `<div class="app-toolbar"><div><h2>${folders.find(([key]) => key === state.mailFolder)[1]}</h2><p>Demo mailbox · visitor@example.com</p></div><input id="mail-search" class="search" type="search" placeholder="Search messages…" aria-label="Search messages" value="${escape(state.mailQuery)}"></div><div class="mail-layout"><div class="mail-list" id="mail-list" aria-label="Messages"></div><article class="reader" id="mail-reader" aria-label="Message preview"></article></div>`, button('compose', '+ Compose', '', 'primary'));
  paintMail();
}
function paintMail() {
  const messages = filteredMessages();
  if (!messages.some(message => message.id === state.selectedMail)) state.selectedMail = messages[0]?.id;
  document.getElementById('mail-list').innerHTML = messages.length ? messages.map(message => `<button class="message-row ${message.id === state.selectedMail ? 'selected' : ''} ${message.unread ? 'unread' : ''}" data-action="read:${message.id}" ${message.id === state.selectedMail ? 'aria-current="true"' : ''}><span class="from">${escape(message.name)}<time>${escape(message.time)}</time></span><span class="subject">${message.starred ? '★ ' : ''}${escape(message.subject)}</span><span class="snippet">${escape(message.body.replaceAll('\n', ' '))}</span></button>`).join('') : '<p class="empty">No messages in this view.</p>';
  const message = messages.find(item => item.id === state.selectedMail);
  document.getElementById('mail-reader').innerHTML = message ? `<div class="reader-head"><span>${message.folder === 'sent' ? 'SIMULATED SENT MESSAGE' : message.folder === 'drafts' ? 'DRAFT MESSAGE' : 'MESSAGE PREVIEW'}</span><span>${escape(message.time)}</span></div><h3>${escape(message.subject)}</h3><div class="sender-block"><div class="avatar">${escape(message.name.slice(0, 1))}</div><div><strong>${escape(message.name)}</strong><span>${escape(message.address)}</span></div></div><div class="message-body">${escape(message.body)}</div>${message.folder === 'drafts' ? '<p class="draft-note">This message is a draft. Continue editing to simulate sending it.</p>' : ''}<div class="reader-actions">${button(message.folder === 'drafts' ? `edit-draft:${message.id}` : `reply:${message.id}`, message.folder === 'drafts' ? 'Edit draft' : '↩ Reply', '', 'primary')}${button(`star:${message.id}`, message.starred ? '★ Unstar' : '☆ Star')}${message.folder !== 'archive' && message.folder !== 'trash' ? button(`archive:${message.id}`, 'Archive') : ''}${message.folder !== 'trash' ? button(`trash:${message.id}`, 'Delete', '', 'danger') : button(`restore:${message.id}`, 'Restore to inbox')}</div>` : '<p class="empty">Select a message to read it here.</p>';
}
function compose(message = null, draft = false) {
  openEditor(draft ? 'Continue draft' : 'Compose a message', `<form id="compose-form" data-draft-id="${draft ? message.id : ''}"><div class="form-grid"><div class="full">${field('To', 'to', message ? message.address : '', 'email', 'required maxlength="180" placeholder="someone@example.com"')}</div><div class="full">${field('Subject', 'subject', message ? draft ? message.subject : `Re: ${message.subject}` : '', 'text', 'required maxlength="180"')}</div><label class="field full">Message<textarea name="body" required maxlength="10000" rows="8">${escape(draft ? message.body : '')}</textarea></label></div><p class="form-help">Portfolio demo: this message stays inside your browser. Nothing is sent to the recipient.</p><div class="form-actions"><button class="secondary" type="submit" name="intent" value="draft">Save draft</button><button class="primary" type="submit" name="intent" value="send">Simulate send ↗</button></div></form>`);
}

// HARDWARE: sample assets, repairs, requests, and an activity trail.
function hardwareRows() {
  return state.assets.filter(asset => (state.hardwareView !== 'maintenance' || asset.status === 'maintenance') && (state.hardwareStatus === 'all' || asset.status === state.hardwareStatus) && Object.values(asset).join(' ').toLowerCase().includes(state.hardwareQuery.toLowerCase()));
}
function paintHardwareRows() {
  const rows = hardwareRows();
  document.getElementById('asset-table').innerHTML = table(['Asset / equipment', 'Category', 'Department', 'Status', 'Action'], rows.map(asset => `<tr><td><strong>${escape(asset.name)}</strong><br><small>${escape(asset.asset)}</small></td><td>${escape(asset.category)}</td><td>${escape(asset.department)}</td><td>${pill(asset.status)}</td><td><button class="text-button" data-action="asset:${asset.id}">View asset ↗</button></td></tr>`).join(''));
  document.getElementById('asset-count').textContent = `${rows.length} assets in this view`;
}
function renderHardware() {
  const nav = [['inventory', 'All hardware'], ['maintenance', 'Hardware repair'], ['requests', 'Equipment requests'], ['activity', 'Activity log']];
  const stats = `<div class="stats">${[['Total assets', state.assets.length, 'Sample inventory'], ['Active', state.assets.filter(a => a.status === 'active').length, 'Ready for daily use'], ['Maintenance', state.assets.filter(a => a.status === 'maintenance').length, 'Under repair'], ['Requests', state.requests.filter(r => r.status === 'pending').length, 'Awaiting review']].map(([name, value, caption]) => `<div class="stat"><span>${name}</span><strong>${value}</strong><small>${caption}</small></div>`).join('')}</div>`;
  let content;
  if (state.hardwareView === 'requests') content = `<div class="section-bar"><div><h3>Equipment requests</h3><p>Review the sample requests or create your own.</p></div>${button('request-new', '+ New request', '', 'primary')}</div>${table(['Requester', 'Equipment', 'Department', 'Quantity', 'Status', 'Action'], state.requests.map(request => `<tr><td><strong>${escape(request.name)}</strong></td><td>${escape(request.item)}</td><td>${escape(request.department)}</td><td>${request.quantity}</td><td>${pill(request.status)}</td><td>${request.status === 'pending' ? button(`request-approve:${request.id}`, 'Approve') : request.status === 'approved' ? button(`request-fulfill:${request.id}`, 'Mark fulfilled') : 'Complete'}</td></tr>`).join(''))}`;
  else if (state.hardwareView === 'activity') content = `<div class="section-bar"><h3>Activity log</h3></div><ul class="activity-list">${state.activity.map((item, i) => `<li><time>DEMO ACTIVITY ${state.activity.length - i}</time>${escape(item)}</li>`).join('')}</ul>`;
  else content = `<div class="section-bar"><div><h3>${state.hardwareView === 'maintenance' ? 'Hardware repair' : 'Asset inventory'}</h3><p id="asset-count"></p></div>${button('asset-new', '+ Add asset', '', 'primary')}</div><div class="filters"><input class="search" id="asset-search" aria-label="Search assets" placeholder="Search asset, category, department…" value="${escape(state.hardwareQuery)}"><select id="asset-status" aria-label="Filter assets by status">${['all', 'active', 'maintenance', 'inactive'].map(status => `<option value="${status}" ${state.hardwareStatus === status ? 'selected' : ''}>${status === 'all' ? 'All statuses' : status}</option>`).join('')}</select></div><div id="asset-table"></div>`;
  shell('Hardware<span>Hub</span>', nav.map(([key, label]) => [`hardware-view:${key}`, label, state.hardwareView === key]), `<div class="app-toolbar"><div><h2>Hardware Management</h2><p>Asset lifecycle / Portfolio edition</p></div><span class="pill">Demo workspace</span></div><div class="content-pad">${stats}${content}</div>`);
  if (document.getElementById('asset-table')) paintHardwareRows();
}
function editAsset(id) {
  const asset = state.assets.find(item => item.id === id) || { asset: '', name: '', category: 'Laptop', department: 'IT', status: 'active', condition: 'good' };
  openEditor(id ? 'Asset details' : 'Add an asset', `<form id="asset-form" data-id="${id || ''}"><div class="form-grid">${field('Asset number', 'asset', asset.asset, 'text', 'required maxlength="40"')}${field('Equipment name', 'name', asset.name, 'text', 'required maxlength="80"')}${select('Category', 'category', ['Laptop', 'Desktop PC', 'Printer', 'Network'], asset.category)}${select('Department', 'department', ['IT', 'Engineering', 'Operations', 'Production', 'Training'], asset.department)}${select('Status', 'status', ['active', 'maintenance', 'inactive'], asset.status)}${select('Condition', 'condition', ['excellent', 'good', 'fair', 'poor', 'broken'], asset.condition)}</div><p id="asset-error" class="error" role="alert"></p><div class="form-actions"><button class="primary" type="submit">Save asset</button></div></form>`);
}
function requestEquipment() {
  openEditor('Request equipment', `<form id="request-form"><div class="form-grid">${field('Your name', 'name', '', 'text', 'required maxlength="80"')}${select('Department', 'department', ['Production', 'IT', 'Engineering', 'Operations', 'Training'], 'Production')}${field('Equipment', 'item', '', 'text', 'required maxlength="80"')}${field('Quantity', 'quantity', '1', 'number', 'required min="1" max="20" step="1"')}<label class="field full">Reason<textarea name="reason" required maxlength="1000"></textarea></label></div><div class="form-actions"><button class="primary" type="submit">Submit sample request</button></div></form>`);
}

// LABELS: simple sample serial allocation, previews, export, and history-based reprints.
function renderLabels() {
  const settings = state.labelSettings;
  const preview = state.labels.length ? `<div class="labels-grid">${state.labels.map(label => `<div class="print-label"><span>PORTFOLIO DEMO · ${escape(label.project)}</span><strong>${escape(label.model)}</strong><p>WO: ${escape(label.order)}</p><span class="serial-number">${escape(label.serial)}</span><p>SAMPLE LABEL / NOT FOR PRODUCTION</p></div>`).join('')}</div>` : '<p class="empty">Generate a batch to see labels here.</p>';
  let content;
  if (state.labelView === 'history') content = `<div class="section-bar"><h3>Generation &amp; reprint history</h3></div>${state.labelHistory.length ? state.labelHistory.map((batch, i) => `<div class="history-entry"><strong>${batch.type} · ${batch.labels.length} labels</strong><span>${escape(batch.labels[0].project)} / ${escape(batch.labels[0].order)}</span><span>${escape(batch.labels[0].serial)} → ${escape(batch.labels.at(-1).serial)}</span>${button(`reprint:${i}`, 'Reprint this batch')}</div>`).join('') : '<p class="empty">Your generated batches will appear here.</p>'}`;
  else content = `<div class="notice">Try a sample work order. Serial numbers are allocated only inside this page; reprints reuse an existing sample batch.</div><div class="split-panel"><div><div class="section-bar"><h3>Create a label batch</h3></div><form id="label-form"><div class="form-grid">${select('Project', 'project', ['Demo Power Systems', 'Demo Electronics'], settings.project)}${select('Model', 'model', ['Sample control board', 'Sample power module', 'Sample sensor board'], settings.model)}<div class="full">${field('Work order', 'order', settings.order, 'text', 'required maxlength="60"')}</div>${field('Serial prefix', 'prefix', settings.prefix, 'text', 'required maxlength="16" pattern="[A-Za-z0-9-]+"')}${field('Starting number', 'start', settings.start, 'number', 'required min="1" max="999999" step="1"')}${field('Quantity', 'quantity', settings.quantity, 'number', 'required min="1" max="50" step="1"')}</div><p id="label-error" class="error" role="alert"></p><div class="form-actions"><button class="primary" type="submit">Generate labels ↗</button></div></form><p class="form-help">Simplified human-readable label preview. The original app has project-specific layouts, master validation, and production print files.</p></div><div class="preview-panel"><div class="section-bar"><h3>Label preview <span class="muted">/ ${state.labels.length}</span></h3><div>${button('labels-export', 'Export CSV', state.labels.length ? '' : 'disabled')}${button('labels-print', 'Print preview', state.labels.length ? '' : 'disabled')}</div></div>${preview}<p class="preview-caption">Demo serials and a simplified preview layout. Export and browser printing are available after generation.</p></div></div>`;
  shell('Label<span>System</span>', [[ 'labels-view:generate', 'New print / preview', state.labelView === 'generate' ], ['labels-view:history', 'History & reprint', state.labelView === 'history', state.labelHistory.length]], `<div class="app-toolbar"><div><h2>Multi-Project Label Printing</h2><p>Work order → Generate → Preview → Reprint</p></div><span class="pill">Sample serials</span></div><div class="content-pad">${content}</div>`);
}

// REFILL: browser-local CSV parsing and a deliberately simplified part match preview.
function renderRefill() {
  const matched = state.refillRows.filter(row => row.Match === 'Matched').length;
  const unmatched = state.refillRows.filter(row => row.Match === 'Unmatched').length;
  const rows = state.refillRows;
  shell('Refill<span>Automation</span>', [['refill-samples', 'Load sample lists', false], ['refill-parts-download', 'Download part-list template', false], ['refill-loading-download', 'Download loading template', false]], `<div class="app-toolbar"><div><h2>Material Refill Automation</h2><p>Part list + Loading list → Match → Refill CSV</p></div><span class="pill">Browser-local processing</span></div><div class="content-pad"><div class="notice">Start with the sample lists, or upload CSVs matching the templates. Files are processed only in your browser. The original app's XLSX parsing and project-specific production formats are outside this demo.</div><div class="split-panel"><div><div class="file-zone"><label for="parts-file">01 / Part list</label><input type="file" id="parts-file" accept=".csv,text/csv"><p class="muted">${escape(state.partFilename)} · ${state.parts.length} rows<br>Columns: Part_Number, Supplier, Substitute</p>${button('refill-parts-download', 'Download sample CSV ↓')}</div><div class="file-zone"><label for="loading-file">02 / Loading list</label><input type="file" id="loading-file" accept=".csv,text/csv"><p class="muted">${escape(state.loadingFilename)} · ${state.loading.length} rows<br>Columns: Part, Machine, Slot, Designators</p>${button('refill-loading-download', 'Download sample CSV ↓')}</div><form id="refill-form"><div class="form-grid">${field('Line', 'line', state.refillSettings.line, 'text', 'required maxlength="12" pattern="[A-Za-z0-9-]+"')}${select('Output row target', 'rows', ['Original rows', '70 rows', '100 rows'], state.refillSettings.rows)}</div><p id="refill-error" class="error" role="alert"></p><div class="form-actions"><button class="primary" type="submit">Process lists ↗</button></div></form></div><div class="preview-panel"><div class="section-bar"><h3>Match preview</h3>${button('refill-export', 'Export CSV ↓', rows.length ? '' : 'disabled')}</div><div class="result-summary"><span>${rows.length} output rows</span><span>${matched} matched</span><span>${unmatched} unmatched</span></div>${rows.length ? table(['Part number', 'Supplier', 'Substitute', 'Location', 'Match'], rows.slice(0, 100).map(row => `<tr><td><strong>${escape(row.Part_Number || '—')}</strong></td><td>${escape(row.Supplier_Name || '—')}</td><td>${escape(row.Substitute || '—')}</td><td>${escape(row.Part_Location || '—')}</td><td>${pill(row.Match)}</td></tr>`).join('')) : '<p class="empty">Process the lists to see matches and missing parts.</p>'}<p class="preview-caption">Matches use the part number. Unmatched parts remain visible for review. Padding rows keep the requested row target. Output uses a simplified demo schema.</p></div></div></div>`);
}

workspace.addEventListener('input', event => {
  if (event.target.id === 'mail-search') { state.mailQuery = event.target.value; paintMail(); }
  if (event.target.id === 'asset-search') { state.hardwareQuery = event.target.value; paintHardwareRows(); }
});
workspace.addEventListener('change', async event => {
  if (event.target.id === 'asset-status') { state.hardwareStatus = event.target.value; paintHardwareRows(); }
  if (!['parts-file', 'loading-file'].includes(event.target.id)) return;
  const file = event.target.files[0];
  if (!file) return;
  const isParts = event.target.id === 'parts-file';
  try {
    if (file.size > 1024 * 1024) throw new Error('Choose a CSV smaller than 1 MB for this demo.');
    const rows = parseCSV(await file.text());
    const required = isParts ? ['Part_Number', 'Supplier', 'Substitute'] : ['Part', 'Machine', 'Slot', 'Designators'];
    if (required.some(key => !(key in rows[0]))) throw new Error(`Required columns: ${required.join(', ')}.`);
    if (rows.length > 2000) throw new Error('Choose a CSV with no more than 2,000 data rows.');
    state[isParts ? 'parts' : 'loading'] = rows;
    state[isParts ? 'partFilename' : 'loadingFilename'] = file.name;
    state.refillRows = []; renderRefill(); toast(`${file.name} loaded locally.`);
  } catch (error) { event.target.value = ''; toast(error.message); }
});

workspace.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control || control.disabled) return;
  const [action, key] = control.dataset.action.split(':');
  const id = Number(key);
  if (action === 'mail-folder') { state.mailFolder = key; state.mailQuery = ''; state.selectedMail = null; renderMail(); }
  else if (action === 'read') { state.selectedMail = id; state.messages.find(message => message.id === id).unread = false; paintMail(); }
  else if (action === 'compose') compose();
  else if (action === 'reply' || action === 'edit-draft') compose(state.messages.find(message => message.id === id), action === 'edit-draft');
  else if (['star', 'archive', 'trash', 'restore'].includes(action)) {
    const message = state.messages.find(message => message.id === id);
    if (action === 'star') message.starred = !message.starred;
    else message.folder = action === 'restore' ? 'inbox' : action;
    renderMail(); toast(action === 'star' ? 'Star updated.' : `Message moved to ${message.folder}.`);
  } else if (action === 'hardware-view') { state.hardwareView = key; state.hardwareQuery = ''; state.hardwareStatus = 'all'; renderHardware(); }
  else if (action === 'asset') editAsset(id);
  else if (action === 'asset-new') editAsset();
  else if (action === 'request-new') requestEquipment();
  else if (action === 'request-approve' || action === 'request-fulfill') {
    const request = state.requests.find(request => request.id === id);
    request.status = action === 'request-approve' ? 'approved' : 'fulfilled';
    state.activity.unshift(`Equipment request for ${request.item} ${request.status}.`);
    renderHardware(); toast(`Sample request ${request.status}.`);
  } else if (action === 'labels-view') { state.labelView = key; renderLabels(); }
  else if (action === 'reprint') {
    const labels = state.labelHistory[id].labels.map(label => ({ ...label }));
    state.labels = labels;
    state.labelHistory.unshift({ type: 'Reprint', labels });
    state.labelView = 'generate'; renderLabels(); toast('Reprint preview ready. Existing serials were reused.');
  } else if (action === 'labels-export') download('demo-labels.csv', toCSV(state.labels));
  else if (action === 'labels-print') window.print();
  else if (action === 'refill-parts-download') download('demo-part-list.csv', sampleParts);
  else if (action === 'refill-loading-download') download('demo-loading-list.csv', sampleLoading);
  else if (action === 'refill-samples') { state.parts = parseCSV(sampleParts); state.loading = parseCSV(sampleLoading); state.partFilename = 'Sample part list'; state.loadingFilename = 'Sample loading list'; state.refillRows = []; renderRefill(); toast('Both sample lists are ready.'); }
  else if (action === 'refill-export') download('demo-material-refill.csv', toCSV(state.refillRows));
});

editorBody.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  if (form.id === 'compose-form') {
    const intent = event.submitter?.value || 'draft';
    if (![data.to, data.subject, data.body].every(value => value?.trim())) { toast('Complete the recipient, subject, and message.'); return; }
    const draftId = Number(form.dataset.draftId);
    const message = { id: draftId || Date.now(), folder: intent === 'send' ? 'sent' : 'drafts', name: 'You', address: data.to.trim(), subject: data.subject.trim(), body: data.body, time: intent === 'send' ? 'Just now' : 'Draft', unread: false, starred: false };
    state.messages = state.messages.filter(item => item.id !== draftId);
    state.messages.unshift(message); state.mailFolder = message.folder; state.mailQuery = ''; state.selectedMail = message.id;
    editor.close(); renderMail(); toast(intent === 'send' ? 'Simulated send complete. No email was delivered.' : 'Draft saved in this demo.');
  } else if (form.id === 'asset-form') {
    const id = Number(form.dataset.id) || Date.now();
    data.asset = data.asset.trim(); data.name = data.name.trim();
    const error = !data.asset || !data.name ? 'Enter an asset number and equipment name.' : state.assets.some(asset => asset.id !== id && asset.asset.toLowerCase() === data.asset.toLowerCase()) ? 'This asset number already exists.' : '';
    if (error) { document.getElementById('asset-error').textContent = error; return; }
    const index = state.assets.findIndex(asset => asset.id === id);
    if (index >= 0) state.assets[index] = { ...data, id };
    else state.assets.unshift({ ...data, id });
    state.activity.unshift(`${index >= 0 ? 'Updated' : 'Added'} asset ${data.asset}: ${data.name} (${data.status}).`);
    editor.close(); renderHardware(); toast('Sample asset saved.');
  } else if (form.id === 'request-form') {
    if (![data.name, data.item, data.reason].every(value => value?.trim())) { toast('Complete the requester, equipment, and reason.'); return; }
    state.requests.unshift({ ...data, id: Date.now(), quantity: Number(data.quantity), status: 'pending' });
    state.activity.unshift(`New sample equipment request: ${data.item}.`);
    editor.close(); renderHardware(); toast('Sample equipment request submitted.');
  }
});

workspace.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  if (form.id === 'label-form') {
    try {
      const labels = generateLabels(data);
      const existing = new Set(state.labelHistory.filter(batch => batch.type === 'New print').flatMap(batch => batch.labels.map(label => label.serial)));
      if (labels.some(label => existing.has(label.serial))) throw new Error('This sample serial range has already been allocated. Choose the next starting number or use History & reprint.');
      state.labels = labels; state.labelHistory.unshift({ type: 'New print', labels: labels.map(label => ({ ...label })) });
      state.labelNext = Number(data.start) + Number(data.quantity);
      state.labelSettings = { ...data, start: state.labelNext };
      renderLabels(); toast(`${labels.length} sample labels generated.`);
    } catch (error) { document.getElementById('label-error').textContent = error.message; }
  } else if (form.id === 'refill-form') {
    try {
      const target = data.rows === 'Original rows' ? 0 : parseInt(data.rows, 10);
      state.refillRows = reconcile(state.parts, state.loading, data.line, target);
      state.refillSettings = data;
      renderRefill(); toast('Processing complete. Review unmatched parts before exporting.');
    } catch (error) { document.getElementById('refill-error').textContent = error.message; }
  }
});

render();
