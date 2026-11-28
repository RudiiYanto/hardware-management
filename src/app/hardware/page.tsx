'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, Filter, Download, ChevronLeft, ChevronRight, QrCode, History, Calendar, CheckCircle, Clock, Trash2 } from 'lucide-react';
import DynamicIcon from '@/components/DynamicIcon';
import HardwareForm from '@/components/HardwareForm';
import HardwareDetail from '@/components/HardwareDetail';
import QRBulkPrintModal from '@/components/QRBulkPrintModal';
import ConfirmRepairModal from '@/components/ConfirmRepairModal';
import { Category, HardwareItem } from '@/lib/types';

const statusLabels: Record<string, string> = { active: 'Active', inactive: 'Inactive', maintenance: 'Repaired', disposed: 'Disposed', lost: 'Lost' };
const conditionColors: Record<string, string> = { excellent: 'text-emerald-400', good: 'text-blue-400', fair: 'text-amber-400', poor: 'text-orange-400', broken: 'text-red-400' };
const conditionLabels: Record<string, string> = { excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' };

function getStatusBadge(s: string) { return `badge badge-${s}`; }

function getItemName(item: HardwareItem): string {
    const d = item.data;
    for (const k of ['pc_name', 'laptop_name', 'printer_name', 'scanner_name', 'device_name', 'router_name']) {
        if (d[k]) return String(d[k]);
    }
    const b = d['brand'] ? String(d['brand']) : '';
    const m = d['model'] ? String(d['model']) : '';
    if (b || m) return `${b} ${m}`.trim();
    const keys = Object.keys(d);
    return keys.length > 0 ? String(d[keys[0]]) : '-';
}

function getMaintenanceStatus(item: HardwareItem, currentMs: number): string {
    if (!item.next_maintenance_date) return item.latest_maintenance_status === 'completed' ? 'completed' : 'maintenance';

    // Check in real-time
    const now = new Date(currentMs);
    now.setHours(0, 0, 0, 0);

    const nextDate = new Date(item.next_maintenance_date);
    nextDate.setHours(0, 0, 0, 0);

    // If today has reached or surpassed the next maintenance date, switch to maintenance mode
    return now.getTime() >= nextDate.getTime() ? 'maintenance' : 'completed';
}

export default function HardwarePage() {
    const router = useRouter();
    const [categories, setCategories] = useState<Category[]>([]);
    const [items, setItems] = useState<HardwareItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterCondition, setFilterCondition] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [sort, setSort] = useState('newest');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [selectedItems, setSelectedItems] = useState<number[]>([]);

    const [departments, setDepartments] = useState<string[]>([]);
    const [showForm, setShowForm] = useState(false);
    const [showDetail, setShowDetail] = useState(false);
    const [selectedItem, setSelectedItem] = useState<HardwareItem | null>(null);
    const [formCategory, setFormCategory] = useState<Category | null>(null);

    const [showQRPrint, setShowQRPrint] = useState(false);
    const [qrPrintItems, setQRPrintItems] = useState<HardwareItem[]>([]);

    const [repairModal, setRepairModal] = useState<{ item: HardwareItem; status: 'completed' } | null>(null);
    const [isRepairSubmitting, setIsRepairSubmitting] = useState(false);
    const [currentMs, setCurrentMs] = useState(() => Date.now());

    useEffect(() => {
        const int = setInterval(() => setCurrentMs(Date.now()), 1000);
        return () => clearInterval(int);
    }, []);

    useEffect(() => { fetchCategories(); fetchDepartments(); }, []);

    const fetchDepartments = async () => {
        try { const r = await fetch('/api/departments'); if (r.ok) setDepartments(await r.json()); } catch (e) { console.error(e); }
    };

    const fetchItems = useCallback(async () => {
        setLoading(true);
        try {
            const p = new URLSearchParams();
            if (filterCategory) p.set('category_id', filterCategory);
            if (filterStatus) p.set('status', filterStatus);
            if (filterCondition) p.set('condition', filterCondition);
            if (filterDepartment) p.set('department', filterDepartment);
            if (sort) p.set('sort', sort);
            if (search) p.set('search', search);
            p.set('page', String(page)); p.set('limit', '20');
            p.set('_t', String(Date.now()));
            const res = await fetch(`/api/hardware?${p}`, { cache: 'no-store' });
            if (res.ok) { const data = await res.json(); setItems(data.items); setTotalPages(data.pagination.totalPages); setTotal(data.pagination.total); }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [filterCategory, filterStatus, filterCondition, filterDepartment, sort, search, page]);

    useEffect(() => {
        fetchItems();
        const interval = setInterval(() => fetchItems(), 60000);
        return () => clearInterval(interval);
    }, [fetchItems]);

    const fetchCategories = async () => {
        try { const r = await fetch('/api/categories'); if (r.ok) setCategories(await r.json()); } catch (e) { console.error(e); }
    };

    const handleAddNew = () => {
        if (!categories.length) return;
        const cat = filterCategory ? categories.find(c => c.id === parseInt(filterCategory)) || categories[0] : categories[0];
        setFormCategory(cat); setSelectedItem(null); setShowForm(true);
    };

    const handleEdit = (item: HardwareItem) => {
        const cat = categories.find(c => c.id === item.category_id);
        if (cat) { setFormCategory(cat); setSelectedItem(item); setShowDetail(false); setShowForm(true); }
    };

    const handleDelete = async (item: HardwareItem) => {
        try { const r = await fetch(`/api/hardware/${item.id}`, { method: 'DELETE' }); if (r.ok) { setShowDetail(false); fetchItems(); } } catch (e) { console.error(e); }
    };

    const handleExportCSV = async () => {
        if (!items.length) return;
        const { exportToExcel } = await import('@/lib/exportExcel');
        const conditionLabel = (c: string) => ({ excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' }[c] || c);
        const statusLabel = (s: string) => ({ active: 'Active', inactive: 'Inactive', maintenance: 'Repaired', disposed: 'Disposed', lost: 'Lost' }[s] || s);
        const fmt = (d: string) => new Date(d).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
        await exportToExcel({
            title: 'All Hardware',
            filename: 'Hardware',
            statusColumn: 'status',
            columns: [
                { header: 'Asset Number', key: 'asset_number', width: 20 },
                { header: 'Category', key: 'category', width: 16 },
                { header: 'Device Name', key: 'device_name', width: 20 },
                { header: 'Status', key: 'status', width: 14 },
                { header: 'Location', key: 'location', width: 22 },
                { header: 'Department', key: 'department', width: 16 },
                { header: 'Create Time', key: 'created_at', width: 22 },
                { header: 'Update Time', key: 'updated_at', width: 22 },
            ],
            data: items.map(i => ({
                asset_number: i.asset_number,
                category: i.category_name || '-',
                device_name: i.data?.device_name || i.data?.pc_name || i.data?.laptop_name || i.data?.monitor_name || '-',
                status: statusLabel(i.status),
                condition: conditionLabel(i.condition),
                location: i.data?.location || '-',
                department: i.data?.department || '-',
                created_at: fmt(i.created_at),
                updated_at: fmt(i.updated_at),
            }))
        });
    };

    const handleMaintenanceChange = async (item: HardwareItem, newStatus: string) => {
        if (newStatus !== 'completed') return;
        setRepairModal({ item, status: 'completed' });
    };

    const confirmMaintenanceSubmit = async (reason: string) => {
        if (!repairModal) return;
        setIsRepairSubmitting(true);
        try {
            const { item } = repairModal;
            const itemData = item.data || {};
            const repairCount = Number(itemData.repair_count_log) || 0;
            const updatedData = { ...itemData, last_maintenance_reason: reason, last_maintenance_date: new Date().toISOString(), repair_count_log: repairCount + 1 };

            await fetch(`/api/hardware/${item.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'active', condition: 'good', data: updatedData })
            });

            await fetch('/api/schedules', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    hardware_id: item.id,
                    department: item.data?.department || '',
                    task_name: 'Routine Maintenance',
                    status: 'completed',
                    reason: reason,
                })
            });
            fetchItems();
            setRepairModal(null);
        } catch (error) {
            console.error("Failed to update schedule and resolve repair:", error);
        } finally {
            setIsRepairSubmitting(false);
        }
    };

    const handleSelectAll = () => {
        if (selectedItems.length === items.length && items.length > 0) {
            setSelectedItems([]);
        } else {
            setSelectedItems(items.map(i => i.id));
        }
    };

    const handleBulkDelete = async () => {
        if (selectedItems.length === 0) return;
        if (!confirm(`Are you sure you want to delete ${selectedItems.length} selected items?`)) return;
        try {
            for (const id of selectedItems) {
                await fetch(`/api/hardware/${id}`, { method: 'DELETE' });
            }
            setSelectedItems([]);
            fetchItems();
        } catch (error) {
            console.error('Failed to delete selected items:', error);
        }
    };

    const handleSelectItem = (id: number) => {
        if (selectedItems.includes(id)) {
            setSelectedItems(selectedItems.filter(itemId => itemId !== id));
        } else {
            setSelectedItems([...selectedItems, id]);
        }
    };

    const handlePrintSemuaQR = async () => {
        try {
            if (selectedItems.length > 0) {
                const selectedData = items.filter(i => selectedItems.includes(i.id));
                setQRPrintItems(selectedData);
                setShowQRPrint(true);
            } else {
                const p = new URLSearchParams();
                if (filterCategory) p.set('category_id', filterCategory);
                if (filterStatus) p.set('status', filterStatus);
                if (filterCondition) p.set('condition', filterCondition);
                if (filterDepartment) p.set('department', filterDepartment);
                if (sort) p.set('sort', sort);
                if (search) p.set('search', search);
                p.set('page', '1'); p.set('limit', '1000'); // Fetch max 1000 for QR
                const res = await fetch(`/api/hardware?${p}`);
                if (res.ok) {
                    const data = await res.json();
                    setQRPrintItems(data.items);
                    setShowQRPrint(true);
                }
            }
        } catch (err) { console.error("Failed to load QR Data", err); }
    };

    const detailCategory = selectedItem ? categories.find(c => c.id === selectedItem.category_id) : null;

    return (
        <div className="space-y-5 animate-fade-in">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="page-title text-2xl sm:text-3xl">All Hardware</h1>
                    <p className="text-surface-400 text-sm mt-1">{total} registered items</p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                    {selectedItems.length > 0 && (
                        <button onClick={handleBulkDelete} className="btn-danger text-xs"><Trash2 className="w-3.5 h-3.5" /> Delete ({selectedItems.length})</button>
                    )}
                    <button onClick={handlePrintSemuaQR} className="btn-secondary text-xs"><QrCode className="w-3.5 h-3.5" /> Print QR</button>
                    <button onClick={handleExportCSV} className="btn-secondary text-xs"><Download className="w-3.5 h-3.5" /> Export</button>
                </div>
            </div>

            {/* Filters */}
            <div className="glass-card p-3 sm:p-4">
                <div className="flex items-center gap-2">
                    <div className="relative flex-[2] min-w-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-400 pointer-events-none" />
                        <input type="text" placeholder="Search asset number, name..." value={search}
                            onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="input-field w-full !pl-9 text-xs" />
                    </div>
                    <div className="relative flex-1 min-w-0">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500 pointer-events-none" />
                        <select value={filterCategory} onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }} className="select-field !pl-9 text-xs w-full">
                            <option value="">All Categories</option>
                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }} className="select-field text-xs w-full">
                            <option value="">All Status</option>
                            <option value="active">Active</option><option value="inactive">Inactive</option>
                            <option value="maintenance">Repaired</option><option value="disposed">Disposed</option><option value="lost">Lost</option>
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={filterCondition} onChange={(e) => { setFilterCondition(e.target.value); setPage(1); }} className="select-field text-xs w-full">
                            <option value="">All Conditions</option>
                            <option value="excellent">Excellent</option><option value="good">Good</option>
                            <option value="fair">Fair</option><option value="poor">Poor</option><option value="broken">Broken</option>
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={filterDepartment} onChange={(e) => { setFilterDepartment(e.target.value); setPage(1); }} className="select-field text-xs w-full">
                            <option value="">All Departments</option>
                            {departments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="select-field text-xs w-full">
                            <option value="newest">Newest</option>
                            <option value="oldest">Oldest</option>
                            <option value="asset_asc">Asset (A-Z)</option>
                            <option value="asset_desc">Asset (Z-A)</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Table */}
            <div className="glass-card overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-8 h-8 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
                    </div>
                ) : items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                        <div className="w-14 h-14 rounded-2xl bg-surface-800/50 flex items-center justify-center mb-3"><Search className="w-6 h-6 text-surface-500" /></div>
                        <p className="text-surface-300 text-sm">No hardware found</p>
                        <p className="text-surface-500 text-xs mt-1">Change filters or add new data</p>
                    </div>
                ) : (
                    <>
                        <div className="hidden md:block overflow-x-auto w-full">
                            <table className="w-full text-left">
                                <thead><tr className="border-b border-surface-700/40">
                                    <th className="table-header w-10 text-center border-r border-surface-700/30">
                                        <input
                                            type="checkbox"
                                            className="rounded border-surface-600 bg-surface-800 text-primary-500 focus:ring-primary-500/50"
                                            checked={selectedItems.length === items.length && items.length > 0}
                                            onChange={handleSelectAll}
                                        />
                                    </th>
                                    <th className="table-header whitespace-nowrap">Asset Number</th>
                                    <th className="table-header whitespace-nowrap">Category</th>
                                    <th className="table-header whitespace-nowrap">Name</th>
                                    <th className="table-header whitespace-nowrap">Status</th>
                                    <th className="table-header whitespace-nowrap">Condition</th>
                                    <th className="table-header whitespace-nowrap">MAINTENANCE ↕</th>
                                    <th className="table-header whitespace-nowrap">Location</th>
                                    <th className="table-header whitespace-nowrap">Department</th>
                                    <th className="table-header whitespace-nowrap">Create Time</th>
                                    <th className="table-header whitespace-nowrap">Update Time</th>
                                </tr></thead>
                                <tbody>
                                    {items.map((item) => (
                                        <tr key={item.id} onClick={() => { setSelectedItem(item); setShowDetail(true); }}
                                            className="border-b border-surface-700/20 hover:bg-surface-800/40 transition-colors cursor-pointer group">
                                            <td className="table-cell text-center border-r border-surface-700/30" onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    className="rounded border-surface-600 bg-surface-800 text-primary-500 focus:ring-primary-500/50"
                                                    checked={selectedItems.includes(item.id)}
                                                    onChange={() => handleSelectItem(item.id)}
                                                />
                                            </td>
                                            <td className="table-cell"><span className="inline-block px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-300 font-mono text-[11px] font-semibold border border-sky-500/20 whitespace-nowrap">{item.asset_number}</span></td>
                                            <td className="table-cell"><div className="flex items-center gap-1.5"><DynamicIcon name={item.category_icon || 'box'} className="w-3.5 h-3.5 text-surface-500" /><span className="text-xs text-surface-400">{item.category_name}</span></div></td>
                                            <td className="table-cell text-surface-200 text-xs font-medium">{getItemName(item)}</td>
                                            <td className="table-cell"><span className={getStatusBadge(item.status)}>{statusLabels[item.status]}</span></td>
                                            <td className="table-cell"><span className={`text-[11px] font-medium ${conditionColors[item.condition]}`}>{conditionLabels[item.condition]}</span></td>
                                            <td className="table-cell">
                                                {['laptop', 'pc', 'pc-desktop', 'printer'].includes((item.category_slug || '').toLowerCase()) ? (
                                                    <div className="flex flex-col gap-1 items-start">
                                                        {getMaintenanceStatus(item, currentMs) === 'completed' ? (
                                                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-md text-[10px] font-bold shadow-sm mb-0.5">
                                                                <CheckCircle className="w-3 h-3" /> SELESAI
                                                            </div>
                                                        ) : (
                                                            <div className="relative inline-block w-full min-w-[90px] mb-0.5">
                                                                <select
                                                                    value="maintenance"
                                                                    onChange={(e) => { e.stopPropagation(); handleMaintenanceChange(item, e.target.value); }}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    className="w-full appearance-none flex items-center gap-1 pl-2.5 pr-7 py-1 rounded-md text-[10px] font-bold border transition-colors outline-none cursor-pointer bg-red-500/15 text-red-500 border-red-500/30 hover:bg-red-500/20"
                                                                >
                                                                    <option value="maintenance" className="bg-surface-800 text-red-400 font-bold">⚠️ MAINTENANCE</option>
                                                                    <option value="completed" className="bg-surface-800 text-emerald-400 font-semibold">✓ DONE</option>
                                                                </select>
                                                                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                                                                    <svg className="w-3 h-3 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {(item.last_maintenance_date || item.next_maintenance_date) && (
                                                            <div className="flex flex-col gap-0.5">
                                                                {item.last_maintenance_date && (
                                                                    <span className="flex items-center gap-1 text-[10px] text-surface-400 font-medium tracking-wide">
                                                                        <History className="w-3 h-3" /> Last: {new Date(item.last_maintenance_date).toLocaleDateString('en-GB')}
                                                                    </span>
                                                                )}
                                                                {item.next_maintenance_date && (
                                                                    <span className="flex items-center gap-1 text-[10px] text-purple-400 font-medium tracking-wide">
                                                                        <Calendar className="w-3 h-3" /> Next: {new Date(item.next_maintenance_date).toLocaleDateString('en-GB')}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : <span className="text-[11px] font-medium text-surface-500">-</span>}
                                            </td>
                                            <td className="table-cell text-surface-300 text-[11px] font-medium whitespace-nowrap">{item.data?.location || '-'}</td>
                                            <td className="table-cell text-surface-300 text-[11px] font-medium whitespace-nowrap">{item.data?.department || '-'}</td>
                                            <td className="table-cell text-surface-500 text-[11px] whitespace-nowrap">{new Date(item.created_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</td>
                                            <td className="table-cell text-surface-500 text-[11px] whitespace-nowrap">{item.updated_at !== item.created_at ? new Date(item.updated_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="md:hidden p-3 space-y-2">
                            {items.map((item) => (
                                <div key={item.id} onClick={() => { setSelectedItem(item); setShowDetail(true); }}
                                    className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30 active:bg-surface-800/60 transition-colors cursor-pointer">
                                    <div className="flex items-center justify-between mb-1.5">
                                        <span className="inline-block px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-300 font-mono text-[11px] font-semibold border border-sky-500/20">{item.asset_number}</span>
                                        <span className={getStatusBadge(item.status)}>{statusLabels[item.status]}</span>
                                    </div>
                                    <p className="text-sm text-surface-100 font-medium truncate">{getItemName(item)}</p>
                                    <div className="flex items-center justify-between mt-1.5">
                                        <div className="flex items-center gap-1.5"><DynamicIcon name={item.category_icon || 'box'} className="w-3 h-3 text-surface-500" /><span className="text-[11px] text-surface-500">{item.category_name}</span></div>
                                        <span className="text-[10px] text-surface-400">{item.data?.department || '-'}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-surface-700/30">
                        <p className="text-[11px] text-surface-500">Page {page}/{totalPages} ({total})</p>
                        <div className="flex items-center gap-1">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-ghost p-1.5"><ChevronLeft className="w-4 h-4" /></button>
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                let n: number;
                                if (totalPages <= 5) n = i + 1;
                                else if (page <= 3) n = i + 1;
                                else if (page >= totalPages - 2) n = totalPages - 4 + i;
                                else n = page - 2 + i;
                                return (
                                    <button key={n} onClick={() => setPage(n)}
                                        className={`w-7 h-7 rounded-lg text-[11px] font-medium transition-all ${page === n ? 'bg-primary-600 text-white shadow-lg shadow-primary-600/30' : 'text-surface-400 hover:bg-surface-700/40'}`}>
                                        {n}
                                    </button>
                                );
                            })}
                            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-ghost p-1.5"><ChevronRight className="w-4 h-4" /></button>
                        </div>
                    </div>
                )}
            </div>

            {showForm && formCategory && <HardwareForm category={formCategory} item={selectedItem} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); fetchItems(); }} />}
            {showDetail && selectedItem && detailCategory && <HardwareDetail item={selectedItem} category={detailCategory} onClose={() => setShowDetail(false)} onEdit={() => handleEdit(selectedItem)} onDelete={() => handleDelete(selectedItem)} />}
            {showQRPrint && <QRBulkPrintModal items={qrPrintItems} categories={categories} onClose={() => setShowQRPrint(false)} />}

            <ConfirmRepairModal
                open={!!repairModal}
                item={repairModal?.item || null}
                status={repairModal?.status || 'completed'}
                onConfirm={confirmMaintenanceSubmit}
                onCancel={() => setRepairModal(null)}
                isSubmitting={isRepairSubmitting}
            />
        </div>
    );
}
