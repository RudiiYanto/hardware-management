'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, ArrowLeft, Download, Upload, ChevronLeft, ChevronRight, Filter, QrCode, History, Calendar, CheckCircle, Clock, Trash2 } from 'lucide-react';
import DynamicIcon from '@/components/DynamicIcon';
import HardwareForm from '@/components/HardwareForm';
import HardwareDetail from '@/components/HardwareDetail';
import ImportCSVModal from '@/components/ImportCSVModal';
import QRBulkPrintModal from '@/components/QRBulkPrintModal';
import ConfirmRepairModal from '@/components/ConfirmRepairModal';
import { Category, HardwareItem } from '@/lib/types';

const statusLabels: Record<string, string> = { active: 'Active', inactive: 'Inactive', maintenance: 'Repaired', disposed: 'Disposed', lost: 'Lost' };
const conditionColors: Record<string, string> = { excellent: 'text-emerald-400', good: 'text-blue-400', fair: 'text-amber-400', poor: 'text-orange-400', broken: 'text-red-400' };
const conditionLabels: Record<string, string> = { excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' };
function getStatusBadgeClass(s: string) { return `badge badge-${s}`; }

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

export default function CategoryDetailPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = use(params);
    const router = useRouter();
    const [category, setCategory] = useState<Category | null>(null);
    const [items, setItems] = useState<HardwareItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterCondition, setFilterCondition] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [sort, setSort] = useState('newest');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [showForm, setShowForm] = useState(false);
    const [showDetail, setShowDetail] = useState(false);
    const [showImport, setShowImport] = useState(false);
    const [selectedItem, setSelectedItem] = useState<HardwareItem | null>(null);
    const [departments, setDepartments] = useState<string[]>([]);
    const [selectedItems, setSelectedItems] = useState<number[]>([]);

    const [showQRPrint, setShowQRPrint] = useState(false);
    const [qrPrintItems, setQRPrintItems] = useState<HardwareItem[]>([]);
    const [repairModal, setRepairModal] = useState<{ item: HardwareItem; status: 'completed' } | null>(null);
    const [isRepairSubmitting, setIsRepairSubmitting] = useState(false);
    const [bulkRepairModal, setBulkRepairModal] = useState(false);
    const [bulkRepairReason, setBulkRepairReason] = useState('');
    const [isBulkRepairSubmitting, setIsBulkRepairSubmitting] = useState(false);
    const [currentMs, setCurrentMs] = useState(() => Date.now());

    useEffect(() => {
        const int = setInterval(() => setCurrentMs(Date.now()), 1000);
        return () => clearInterval(int);
    }, []);

    useEffect(() => { fetchCategory(); fetchDepartments(); }, [slug]);

    const fetchDepartments = async () => {
        try { const r = await fetch('/api/departments'); if (r.ok) setDepartments(await r.json()); } catch (e) { console.error(e); }
    };

    const fetchCategory = async () => {
        try {
            const res = await fetch('/api/categories');
            if (res.ok) { const cats: Category[] = await res.json(); setCategory(cats.find(c => c.slug === slug) || null); }
        } catch (err) { console.error(err); }
    };

    const fetchItems = useCallback(async () => {
        if (!category) return;
        setLoading(true);
        try {
            const p = new URLSearchParams();
            p.set('category_id', String(category.id));
            if (filterStatus) p.set('status', filterStatus);
            if (filterCondition) p.set('condition', filterCondition);
            if (filterDepartment) p.set('department', filterDepartment);
            p.set('sort', sort);
            if (search) p.set('search', search);
            p.set('page', String(page)); p.set('limit', '20'); p.set('_t', String(Date.now()));
            const res = await fetch(`/api/hardware?${p}`, { cache: 'no-store' });
            if (res.ok) { const data = await res.json(); setItems(data.items); setTotalPages(data.pagination.totalPages); setTotal(data.pagination.total); }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [category, filterStatus, filterCondition, filterDepartment, sort, search, page]);

    useEffect(() => {
        if (category) fetchItems();
        const interval = setInterval(() => {
            if (category) fetchItems();
        }, 60000);
        return () => clearInterval(interval);
    }, [category, fetchItems]);

    const getDisplayColumns = () => {
        if (!category) return [];
        let cols = category.fields.slice(0, 2);
        
        if (category.slug.toLowerCase() === 'router') {
            const wifiCol = category.fields.find(f => f.key === 'wifi_password');
            if (wifiCol && !cols.some(c => c.key === 'wifi_password')) {
                cols.push(wifiCol);
            }
        }
        if (['laptop', 'pc', 'pc-desktop'].includes(category.slug.toLowerCase())) {
            const ramCol = category.fields.find(f => f.key === 'ram_gb');
            if (ramCol && !cols.some(c => c.key === 'ram_gb')) {
                cols.push(ramCol);
            }
        }
        return cols;
    };

    const handleExportCSV = async () => {
        if (!category || !items.length) return;
        try {
            const p = new URLSearchParams();
            p.set('category_id', String(category.id));
            if (filterStatus) p.set('status', filterStatus);
            if (filterCondition) p.set('condition', filterCondition);
            if (filterDepartment) p.set('department', filterDepartment);
            if (sort) p.set('sort', sort);
            if (search) p.set('search', search);
            p.set('page', '1'); p.set('limit', '10000'); 
            const res = await fetch(`/api/hardware?${p}`);
            let exportData = items;
            if (res.ok) {
                const data = await res.json();
                exportData = data.items;
            }

            const { exportToExcel } = await import('@/lib/exportExcel');
            const conditionLabel = (c: string) => ({ excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' }[c] || c);
            const statusLabel = (s: string) => ({ active: 'Active', inactive: 'Inactive', maintenance: 'Repaired', disposed: 'Disposed', lost: 'Lost' }[s] || s);
            const fmt = (d: string) => new Date(d).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
            
            const cols = [
                { header: 'Asset Number', key: 'asset_number', width: 20 },
                { header: 'Status', key: 'status', width: 14 },
                { header: 'Condition', key: 'condition', width: 14 },
                ...category.fields.map(f => ({ header: f.label, key: f.key, width: 18 })),
                { header: 'Create Time', key: 'created_at', width: 22 },
                { header: 'Update Time', key: 'updated_at', width: 22 },
            ];
            
            if (['laptop', 'pc', 'pc-desktop', 'printer'].includes(category.slug.toLowerCase())) {
                cols.splice(3, 0, 
                    { header: 'Last Maintenance', key: 'last_maintenance_date', width: 22 },
                    { header: 'Next Maintenance', key: 'next_maintenance_date', width: 22 }
                );
            }

            await exportToExcel({
                title: category.name,
                filename: category.slug,
                statusColumn: 'status',
                columns: cols,
                data: exportData.map((i: any) => ({
                    asset_number: i.asset_number,
                    status: statusLabel(i.status),
                    condition: conditionLabel(i.condition),
                    last_maintenance_date: i.last_maintenance_date ? new Date(i.last_maintenance_date).toLocaleDateString('en-GB') : '-',
                    next_maintenance_date: i.next_maintenance_date ? new Date(i.next_maintenance_date).toLocaleDateString('en-GB') : '-',
                    ...Object.fromEntries(category.fields.map(f => [f.key, i.data[f.key] || '-'])),
                    created_at: fmt(i.created_at),
                    updated_at: fmt(i.updated_at),
                }))
            });
        } catch (e) { console.error('Export Error', e); }
    };

    const handleDelete = async (item: HardwareItem) => {
        try { const r = await fetch(`/api/hardware/${item.id}`, { method: 'DELETE' }); if (r.ok) { setShowDetail(false); fetchItems(); } } catch (e) { console.error(e); }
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
        if (!category) return;
        try {
            if (selectedItems.length > 0) {
                const selectedData = items.filter(i => selectedItems.includes(i.id));
                setQRPrintItems(selectedData);
                setShowQRPrint(true);
            } else {
                const p = new URLSearchParams();
                p.set('category_id', String(category.id));
                if (filterStatus) p.set('status', filterStatus);
                if (filterCondition) p.set('condition', filterCondition);
                if (filterDepartment) p.set('department', filterDepartment);
                if (sort) p.set('sort', sort);
                if (search) p.set('search', search);
                p.set('page', '1'); p.set('limit', '1000'); // max 1000
                const res = await fetch(`/api/hardware?${p}`);
                if (res.ok) {
                    const data = await res.json();
                    setQRPrintItems(data.items);
                    setShowQRPrint(true);
                }
            }
        } catch (err) { console.error("Gagal load QR Data", err); }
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
                    scheduled_date: new Date().toISOString().split('T')[0],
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

    const handleBulkMaintenanceDone = async (reason: string) => {
        if (selectedItems.length === 0 || !reason.trim()) return;
        setIsBulkRepairSubmitting(true);
        try {
            for (const id of selectedItems) {
                const item = items.find(i => i.id === id);
                if (!item) continue;
                // Only process items that are in maintenance pending state
                const mStatus = getMaintenanceStatus(item, currentMs);
                if (mStatus !== 'maintenance') continue;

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
                        scheduled_date: new Date().toISOString().split('T')[0],
                        status: 'completed',
                        reason: reason,
                    })
                });
            }
            setSelectedItems([]);
            setBulkRepairModal(false);
            setBulkRepairReason('');
            fetchItems();
            window.dispatchEvent(new Event('maintenance-updated'));
        } catch (error) {
            console.error('Failed to process bulk maintenance done:', error);
        } finally {
            setIsBulkRepairSubmitting(false);
        }
    };

    if (!category && !loading) return (
        <div className="flex flex-col items-center justify-center h-[60vh]">
            <p className="text-surface-400 mb-4">Category not found</p>
            <Link href="/" className="btn-primary">Back to Dashboard</Link>
        </div>
    );

    if (!category) return (
        <div className="flex items-center justify-center h-[60vh]">
            <div className="w-12 h-12 border-4 border-primary-800 border-t-primary-400 rounded-full animate-spin" />
        </div>
    );

    const displayCols = getDisplayColumns();

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <Link href="/" className="inline-flex items-center gap-1 text-surface-500 hover:text-primary-400 text-sm mb-3 transition-colors">
                    <ArrowLeft className="w-4 h-4" /> Dashboard
                </Link>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-600/20 to-primary-800/10 flex items-center justify-center">
                            <DynamicIcon name={category.icon} className="w-6 h-6 text-primary-400" />
                        </div>
                        <div>
                            <h1 className="page-title text-3xl">{category.name}</h1>
                            <p className="text-surface-400 text-sm mt-0.5">{total} item · {category.description}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {selectedItems.length > 0 && (
                            <>
                                {category && ['laptop', 'pc', 'pc-desktop', 'printer'].includes(category.slug.toLowerCase()) && (
                                    <button onClick={() => { setBulkRepairReason(''); setBulkRepairModal(true); }} className="btn-primary py-1.5 px-3 text-xs bg-emerald-500 hover:bg-emerald-400 text-surface-950 border-emerald-400 flex items-center gap-1.5">
                                        <CheckCircle className="w-4 h-4" /> Done Maintenance ({selectedItems.length})
                                    </button>
                                )}
                                <button onClick={handleBulkDelete} className="btn-danger"><Trash2 className="w-4 h-4" /> Delete ({selectedItems.length})</button>
                            </>
                        )}
                        <button onClick={handlePrintSemuaQR} className="btn-secondary"><QrCode className="w-4 h-4" /> Print QR</button>
                        <button onClick={() => setShowImport(true)} className="btn-secondary"><Upload className="w-4 h-4" /> Import</button>
                        <button onClick={handleExportCSV} className="btn-secondary"><Download className="w-4 h-4" /> Export</button>
                        <button onClick={() => { setSelectedItem(null); setShowForm(true); }} className="btn-primary"><Plus className="w-4 h-4" /> Add {category.name}</button>
                    </div>
                </div>
            </div>

            <div className="glass-card p-3 sm:p-4">
                <div className="flex items-center gap-2">
                    <div className="relative flex-[2] min-w-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-400 pointer-events-none" />
                        <input type="text" placeholder="Search asset number or data..." value={search}
                            onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="input-field w-full !pl-9 text-xs" />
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

            <div className="glass-card overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-10 h-10 border-4 border-primary-800 border-t-primary-400 rounded-full animate-spin" />
                    </div>
                ) : items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="w-16 h-16 rounded-2xl bg-surface-800/50 flex items-center justify-center mb-4">
                            <DynamicIcon name={category.icon} className="w-7 h-7 text-surface-500" />
                        </div>
                        <p className="text-surface-400 text-sm">No {category.name.toLowerCase()} registered yet</p>
                        <button onClick={() => { setSelectedItem(null); setShowForm(true); }} className="btn-primary mt-4 text-sm">
                            <Plus className="w-4 h-4" /> Add First {category.name}
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto w-full">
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
                                {displayCols.map(col => <th key={col.key} className="table-header whitespace-nowrap">{col.label}</th>)}
                                <th className="table-header whitespace-nowrap">Status</th>
                                <th className="table-header whitespace-nowrap">Condition</th>
                                {category && ['laptop', 'pc', 'pc-desktop', 'printer'].includes(category.slug.toLowerCase()) && <th className="table-header whitespace-nowrap">MAINTENANCE ↕</th>}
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
                                        {displayCols.map(col => (
                                            <td key={col.key} className="table-cell text-surface-300 text-sm">
                                                {col.key === 'purchase_price' && item.data[col.key] ? `Rp ${Number(item.data[col.key]).toLocaleString('en-US')}` : String(item.data[col.key] || '-')}
                                            </td>
                                        ))}
                                        <td className="table-cell"><span className={getStatusBadgeClass(item.status)}>{statusLabels[item.status]}</span></td>
                                        <td className="table-cell"><span className={`text-[11px] font-medium ${conditionColors[item.condition]}`}>{conditionLabels[item.condition]}</span></td>
                                        {category && ['laptop', 'pc', 'pc-desktop', 'printer'].includes(category.slug.toLowerCase()) && (
                                            <td className="table-cell">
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
                                            </td>
                                        )}
                                        <td className="table-cell text-surface-300 text-xs font-medium whitespace-nowrap">{item.data?.location || '-'}</td>
                                        <td className="table-cell text-surface-300 text-xs font-medium whitespace-nowrap">{item.data?.department || '-'}</td>
                                        <td className="table-cell text-surface-500 text-xs whitespace-nowrap">{new Date(item.created_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</td>
                                        <td className="table-cell text-surface-500 text-xs whitespace-nowrap">{item.updated_at !== item.created_at ? new Date(item.updated_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-6 py-4 border-t border-surface-700/30">
                        <p className="text-xs text-surface-500">Page {page} of {totalPages} ({total} items)</p>
                        <div className="flex items-center gap-2">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-ghost"><ChevronLeft className="w-4 h-4" /></button>
                            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-ghost"><ChevronRight className="w-4 h-4" /></button>
                        </div>
                    </div>
                )}
            </div>

            {showForm && <HardwareForm category={category} item={selectedItem} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); fetchItems(); }} />}
            {showDetail && selectedItem && <HardwareDetail item={selectedItem} category={category} onClose={() => setShowDetail(false)} onEdit={() => { setShowDetail(false); setShowForm(true); }} onDelete={() => handleDelete(selectedItem)} />}
            {showImport && <ImportCSVModal categories={[category]} initialCategory={category} onClose={() => setShowImport(false)} onSuccess={() => { setShowImport(false); fetchItems(); }} />}
            {showQRPrint && <QRBulkPrintModal items={qrPrintItems} categories={[category]} onClose={() => setShowQRPrint(false)} />}

            <ConfirmRepairModal
                open={!!repairModal}
                item={repairModal?.item || null}
                status={repairModal?.status || 'completed'}
                onConfirm={confirmMaintenanceSubmit}
                onCancel={() => setRepairModal(null)}
                isSubmitting={isRepairSubmitting}
            />

            {/* Bulk Maintenance Done Modal */}
            {bulkRepairModal && (
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setBulkRepairModal(false)}>
                    <div className="modal-content p-6 w-full max-w-md mx-auto relative flex flex-col animate-scale-in">
                        <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                            <CheckCircle className="text-emerald-400 w-5 h-5" />
                            <span className="text-surface-100">Bulk Done Maintenance</span>
                        </h3>
                        <p className="text-sm text-surface-400 mb-5 leading-relaxed">
                            You are about to mark <strong className="text-primary-300">{selectedItems.length} items</strong> as maintenance completed.
                            Please write down the job notes / analysis as proof.
                        </p>

                        <div className="mb-6 flex-1">
                            <label className="text-sm font-semibold text-surface-300 mb-2 block">Job Notes / Damage Analysis</label>
                            <textarea
                                value={bulkRepairReason}
                                onChange={(e) => setBulkRepairReason(e.target.value)}
                                placeholder="Example: Routine maintenance completed, all devices checked and cleaned..."
                                className="textarea-field min-h-[120px]"
                                autoFocus
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 mt-auto border-t border-surface-700/40 pt-4">
                            <button
                                onClick={() => setBulkRepairModal(false)}
                                disabled={isBulkRepairSubmitting}
                                className="px-4 py-2 bg-surface-800 text-surface-300 rounded-lg text-xs font-bold hover:bg-surface-700 transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => handleBulkMaintenanceDone(bulkRepairReason)}
                                disabled={!bulkRepairReason.trim() || isBulkRepairSubmitting}
                                className="px-4 py-2 rounded-lg text-xs font-bold transition-all bg-emerald-500 text-surface-950 hover:bg-emerald-400 focus:ring-4 focus:ring-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                            >
                                <CheckCircle className="w-4 h-4" /> {isBulkRepairSubmitting ? 'Processing...' : `Submit & Done (${selectedItems.length})`}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
