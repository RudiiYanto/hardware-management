'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HardwareItem, Category } from '@/lib/types';
import { AlertCircle, CheckCircle, Wrench, XCircle, Search, Clock, Eye, Filter, Printer, FileText, X, Download } from 'lucide-react';
import HardwareDetail from '@/components/HardwareDetail';

export default function MaintenancePage() {
    const [items, setItems] = useState<HardwareItem[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('mendesak');
    const [filterCategory, setFilterCategory] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterCondition, setFilterCondition] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [departments, setDepartments] = useState<string[]>([]);
    const [alertItems, setAlertItems] = useState<HardwareItem[]>([]);
    const [detailItem, setDetailItem] = useState<{ item: HardwareItem; category: Category } | null>(null);
    const [actionModal, setActionModal] = useState<{ item: HardwareItem; status: HardwareItem['status']; condition: HardwareItem['condition'] } | null>(null);
    const [reason, setReason] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [printData, setPrintData] = useState<{ item: HardwareItem; status: 'active' | 'disposed'; condition: HardwareItem['condition']; reason: string; date: string } | null>(null);
    const [mounted, setMounted] = useState(false);
    const [showToast, setShowToast] = useState(false);
    const [selectedItems, setSelectedItems] = useState<number[]>([]);

    useEffect(() => {
        setMounted(true);
        fetchCategories();
        fetchDepartments();
    }, []);

    const fetchDepartments = async () => {
        try { const r = await fetch('/api/departments'); if (r.ok) setDepartments(await r.json()); } catch (e) { console.error(e); }
    };

    useEffect(() => {
        if (actionModal || printData) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [actionModal, printData]);

    const fetchCategories = async () => {
        try {
            const res = await fetch('/api/categories');
            if (res.ok) setCategories(await res.json());
        } catch (error) {
            console.error('Failed to fetch categories:', error);
        }
    };

    const fetchItems = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/hardware?status=maintenance&limit=1000');
            if (res.ok) {
                const data = await res.json();
                const itemsData: HardwareItem[] = data.items || [];

                // Sort by maintenance_start_date or updated_at (oldest first for maintenance)
                itemsData.sort((a, b) => {
                    const dateA = new Date(a.data?.maintenance_start_date || a.updated_at).getTime();
                    const dateB = new Date(b.data?.maintenance_start_date || b.updated_at).getTime();
                    return dateA - dateB;
                });
                setItems(itemsData);

                // Find items that have been in maintenance for >= 1 day
                const now = new Date();
                const overdue = itemsData.filter(item => {
                    const updated = new Date(item.data?.maintenance_start_date || item.updated_at);
                    // Reset times to purely compare calendar dates
                    const dayNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    const dayUpdated = new Date(updated.getFullYear(), updated.getMonth(), updated.getDate());
                    const diffDays = Math.floor((dayNow.getTime() - dayUpdated.getTime()) / (1000 * 60 * 60 * 24));
                    return diffDays >= 1;
                });
                setAlertItems(overdue);
                if (overdue.length > 0) setShowToast(true);
            }
        } catch (error) {
            console.error('Failed to fetch maintenance items:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
        fetchItems();
    }, []);

    useEffect(() => {
        if (showToast) {
            const timer = setTimeout(() => setShowToast(false), 5000);
            return () => clearTimeout(timer);
        }
    }, [showToast]);

    const preparePrint = () => {
        if (!actionModal || !reason.trim()) return;
        setPrintData({
            item: actionModal.item,
            status: actionModal.status as 'active' | 'disposed',
            condition: actionModal.condition,
            reason: reason,
            date: new Date().toISOString()
        });
        setActionModal(null);
    };

    const handlePrintAndSave = async () => {
        if (!printData) return;

        // Buka dialog print langsung (JS blocks until dialog is closed)
        window.print();

        setIsSubmitting(true);
        try {
            const { item, status, condition, reason } = printData;

            // Simpan riwayat alasan ke .data
            const itemData = item.data || {};
            const repairCount = Number(itemData.repair_count_log) || 0;
            const updatedData = { ...itemData, last_maintenance_reason: reason, last_maintenance_date: new Date().toISOString(), repair_count_log: repairCount + 1 };

            const res = await fetch(`/api/hardware/${item.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, condition, data: updatedData })
            });

            if (res.ok) {
                setReason('');
                setPrintData(null);
                fetchItems();
                window.dispatchEvent(new Event('maintenance-updated'));
            }
        } catch (error) {
            console.error('Failed to update status:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true
        });
    };

    const getDeadline = (dateString: string) => {
        const d = new Date(dateString);
        d.setDate(d.getDate() + 7);
        return formatDate(d.toISOString());
    };

    const getDeviceName = (item: HardwareItem) => {
        if (!item || !item.data) return '-';
        return item.data.device_name || item.data.pc_name || item.data.laptop_name || item.data.monitor_name || Object.values(item.data)[0]?.toString() || '-';
    };

    const getStatusBar = (dateString: string) => {
        const now = new Date();
        const updated = new Date(dateString);
        const dayNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const dayUpdated = new Date(updated.getFullYear(), updated.getMonth(), updated.getDate());
        const diffDays = Math.floor((dayNow.getTime() - dayUpdated.getTime()) / (1000 * 60 * 60 * 24));

        const maxDays = 7;
        const boundedDays = Math.max(0, Math.min(diffDays, maxDays));
        const progressPercentage = (boundedDays / maxDays) * 100;

        let barColor = 'bg-emerald-400';
        let bgColor = 'bg-emerald-400/20';
        let textColor = 'text-emerald-400';
        let label = `Newly Entered`;
        let icon = <Clock className="w-3.5 h-3.5" />;

        if (diffDays >= 1 && diffDays <= 3) {
            barColor = 'bg-amber-400';
            bgColor = 'bg-amber-400/20';
            textColor = 'text-amber-400';
            label = `In Progress (${diffDays} Days)`;
        } else if (diffDays >= 4 && diffDays <= maxDays) {
            barColor = 'bg-orange-500';
            bgColor = 'bg-orange-500/20';
            textColor = 'text-orange-500';
            label = `Urgent (${diffDays} Days)`;
            icon = <AlertCircle className="w-3.5 h-3.5" />;
        } else if (diffDays > maxDays) {
            barColor = 'bg-red-500';
            bgColor = 'bg-red-500/20';
            textColor = 'text-red-400 font-bold';
            label = `Overdue (${diffDays} Days)`;
            icon = <AlertCircle className="w-3.5 h-3.5" />;
        }

        return (
            <div className="w-full min-w-[150px] max-w-[200px]">
                <div className={`flex items-center justify-between mb-1.5 ${textColor} text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold`}>
                    <span className="flex items-center gap-1.5">{icon} {label}</span>
                    <span>{progressPercentage.toFixed(0)}%</span>
                </div>
                <div className={`w-full h-1.5 rounded-full ${bgColor} overflow-hidden shadow-inner`}>
                    <div
                        className={`h-full rounded-full ${barColor} shadow-[0_0_10px_rgba(0,0,0,0.2)] transition-all duration-1000 ease-out`}
                        style={{ width: `${Math.max(5, progressPercentage)}%` }}
                    />
                </div>
            </div>
        );
    };

    const filteredItems = items
        .filter(item =>
            (item.asset_number.toLowerCase().includes(search.toLowerCase()) || (item.category_name && item.category_name.toLowerCase().includes(search.toLowerCase()))) &&
            (!filterCategory || String(item.category_id) === filterCategory) &&
            (!filterStatus || item.status === filterStatus) &&
            (!filterCondition || item.condition === filterCondition) &&
            (!filterDepartment || item.data?.department === filterDepartment)
        )
        .sort((a, b) => {
            if (sort === 'mendesak') {
                return new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
            } else if (sort === 'terbaru') {
                return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
            } else if (sort === 'asset_asc') {
                return a.asset_number.localeCompare(b.asset_number);
            } else if (sort === 'asset_desc') {
                return b.asset_number.localeCompare(a.asset_number);
            }
            return 0;
        });

    const handleExportExcel = async () => {
        if (!filteredItems.length) return;
        const { exportToExcel } = await import('@/lib/exportExcel');
        const conditionLabel = (c: string) => ({ excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' }[c] || c);
        const statusLabel = (s: string) => ({ active: 'Active', inactive: 'Inactive', maintenance: 'Repaired', disposed: 'Disposed', lost: 'Lost' }[s] || s);
        const fmt = (d: string) => new Date(d).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
        await exportToExcel({
            title: 'Hardware Repair',
            filename: 'Hardware-Repair',
            statusColumn: 'condition',
            columns: [
                { header: 'Asset Number', key: 'asset_number', width: 20 },
                { header: 'Kategori', key: 'category', width: 16 },
                { header: 'Device Name', key: 'device_name', width: 20 },
                { header: 'Department', key: 'department', width: 16 },
                { header: 'Status', key: 'status', width: 14 },
                { header: 'Kondisi', key: 'condition', width: 14 },
                { header: 'Maintenance Started', key: 'start_date', width: 22 },
                { header: 'Create Time', key: 'created_at', width: 22 },
                { header: 'Update Time', key: 'updated_at', width: 22 },
            ],
            data: filteredItems.map(i => ({
                asset_number: i.asset_number,
                category: i.category_name || '-',
                device_name: getDeviceName(i),
                department: i.data?.department || '-',
                status: statusLabel(i.status),
                condition: conditionLabel(i.condition),
                start_date: fmt(String(i.data?.maintenance_start_date || i.updated_at)),
                created_at: fmt(i.created_at),
                updated_at: fmt(i.updated_at),
            }))
        });
    };

    const handleSelectAll = () => {
        if (selectedItems.length === filteredItems.length) {
            setSelectedItems([]);
        } else {
            setSelectedItems(filteredItems.map(item => item.id));
        }
    };

    const handleSelectItem = (id: number) => {
        if (selectedItems.includes(id)) {
            setSelectedItems(selectedItems.filter(itemId => itemId !== id));
        } else {
            setSelectedItems([...selectedItems, id]);
        }
    };

    const handleBulkAction = async (status: 'active' | 'disposed', condition: 'good' | 'broken') => {
        if (selectedItems.length === 0) return;
        setIsSubmitting(true);
        try {
            for (const id of selectedItems) {
                const item = filteredItems.find(i => i.id === id);
                if (!item) continue;
                const itemData = item.data || {};
                const repairCount = Number(itemData.repair_count_log) || 0;
                const updatedData = { ...itemData, last_maintenance_reason: 'Bulk Action', last_maintenance_date: new Date().toISOString(), repair_count_log: repairCount + 1 };

                await fetch(`/api/hardware/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status, condition, data: updatedData })
                });
            }
            setSelectedItems([]);
            fetchItems();
            window.dispatchEvent(new Event('maintenance-updated'));
        } catch (error) {
            console.error('Failed to perform bulk action:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="space-y-6 animate-fade-in relative z-10 w-full max-w-full overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl page-title flex items-center gap-3">
                        <Wrench className="w-8 h-8 text-primary-400" /> Hardware Repair
                    </h1>
                    <p className="text-sm text-surface-400 mt-2">List of hardware requiring repair or currently undergoing maintenance.</p>
                </div>
                <button onClick={handleExportExcel} className="btn-secondary shrink-0">
                    <Download className="w-4 h-4" /> Export
                </button>
            </div>

            {alertItems.length > 0 && (
                <div className="glass-card border-red-500/20 bg-red-500/5 overflow-hidden">
                    <div className="flex items-start gap-3 p-4 pb-3 border-b border-red-500/10">
                        <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                        <div>
                            <h3 className="text-sm font-semibold text-red-400">Warning: {alertItems.length} Assets Not Yet Repaired!</h3>
                            <p className="text-xs text-red-400/80 mt-0.5">The following hardware have passed their reporting date and are unhandled:</p>
                        </div>
                    </div>
                    <div className="max-h-[160px] overflow-y-auto px-4 pb-4 custom-scrollbar">
                        <table className="w-full text-left text-xs mt-2 relative">
                            <thead className="sticky top-0 bg-[#3a1212] z-10">
                                <tr className="border-b border-red-500/20 text-red-300">
                                    <th className="py-2 px-3 font-semibold">Asset Number</th>
                                    <th className="py-2 px-3 font-semibold">Category</th>
                                    <th className="py-2 px-3 font-semibold">Device Name</th>
                                    <th className="py-2 px-3 font-semibold">Maintenance Date</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-red-500/10 text-red-200/80">
                                {alertItems.map(i => (
                                    <tr key={i.id} className="hover:bg-red-500/10 transition-colors">
                                        <td className="py-2 px-3 font-mono text-red-300 font-medium">{i.asset_number}</td>
                                        <td className="py-2 px-3">{i.category_name}</td>
                                        <td className="py-2 px-3">{getDeviceName(i)}</td>
                                        <td className="py-2 px-3 font-medium text-red-400">{formatDate(String(i.data?.maintenance_start_date || i.updated_at))}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <div className="glass-card p-3 sm:p-4">
                <div className="flex items-center gap-2">
                    <div className="relative flex-[2] min-w-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-400 pointer-events-none" />
                        <input type="text" placeholder="Search asset number, category..." value={search}
                            onChange={(e) => setSearch(e.target.value)} className="input-field w-full !pl-9 text-xs" />
                    </div>
                    <div className="relative flex-1 min-w-0">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500 pointer-events-none" />
                        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="select-field !pl-9 text-xs w-full">
                            <option value="">All Categories</option>
                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={filterDepartment} onChange={(e) => setFilterDepartment(e.target.value)} className="select-field text-xs w-full">
                            <option value="">All Departments</option>
                            {departments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={sort} onChange={(e) => setSort(e.target.value)} className="select-field text-xs w-full">
                            <option value="mendesak">Oldest (Urgent)</option>
                            <option value="terbaru">Newest</option>
                            <option value="asset_asc">Asset (A-Z)</option>
                            <option value="asset_desc">Asset (Z-A)</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="glass-card overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-8 h-8 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
                    </div>
                ) : filteredItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                        <CheckCircle className="w-12 h-12 text-emerald-500/50 mb-3" />
                        <h3 className="text-surface-200 font-medium">Clear!</h3>
                        <p className="text-sm text-surface-400 mt-1">No scheduled device maintenance at this time.</p>
                    </div>
                ) : (
                    <div className="overflow-hidden">
                        {selectedItems.length > 0 && (
                            <div className="bg-primary-900/20 border-b border-primary-500/20 px-4 py-3 flex items-center justify-between animate-fade-in">
                                <span className="text-sm font-medium text-primary-300">
                                    {selectedItems.length} items selected
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleBulkAction('active', 'good')}
                                        disabled={isSubmitting}
                                        className="btn-primary py-1.5 px-3 text-xs bg-emerald-500 hover:bg-emerald-400 text-surface-950 border-emerald-400 disabled:opacity-50 flex items-center gap-1.5"
                                    >
                                        <CheckCircle className="w-3.5 h-3.5" /> Mark as Done
                                    </button>
                                    <button
                                        onClick={() => handleBulkAction('disposed', 'broken')}
                                        disabled={isSubmitting}
                                        className="btn-primary py-1.5 px-3 text-xs bg-red-500 hover:bg-red-400 text-white border-red-400 disabled:opacity-50 flex items-center gap-1.5"
                                    >
                                        <XCircle className="w-3.5 h-3.5" /> Dismantle
                                    </button>
                                </div>
                            </div>
                        )}
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-surface-700/50">
                                    <th className="table-header w-10 text-center">
                                        <input
                                            type="checkbox"
                                            className="rounded border-surface-600 bg-surface-800 text-primary-500 focus:ring-primary-500/50"
                                            checked={selectedItems.length === filteredItems.length && filteredItems.length > 0}
                                            onChange={handleSelectAll}
                                        />
                                    </th>
                                    <th className="table-header whitespace-nowrap">Asset Number</th>
                                    <th className="table-header whitespace-nowrap">Category</th>
                                    <th className="table-header whitespace-nowrap">Device Name</th>
                                    <th className="table-header whitespace-nowrap">Repair Log</th>
                                    <th className="table-header whitespace-nowrap">Department</th>
                                    <th className="table-header whitespace-nowrap">Maintenance Started</th>
                                    <th className="table-header whitespace-nowrap">Deadline</th>
                                    <th className="table-header whitespace-nowrap">Status</th>
                                    <th className="table-header whitespace-nowrap" style={{ textAlign: 'center' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-surface-700/30">
                                {filteredItems.map(item => (
                                    <tr key={item.id} className="hover:bg-surface-800/30 transition-colors group">
                                        <td className="table-cell text-center">
                                            <input
                                                type="checkbox"
                                                className="rounded border-surface-600 bg-surface-800 text-primary-500 focus:ring-primary-500/50"
                                                checked={selectedItems.includes(item.id)}
                                                onChange={() => handleSelectItem(item.id)}
                                            />
                                        </td>
                                        <td className="table-cell">
                                            <span className="inline-block px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-300 font-mono text-[11px] font-semibold border border-sky-500/20">{item.asset_number}</span>
                                        </td>
                                        <td className="table-cell">{item.category_name}</td>
                                        <td className="table-cell font-medium text-surface-200">{getDeviceName(item)}</td>
                                        <td className="table-cell">
                                            <span className="text-xs text-primary-400 font-semibold">{item.repair_count || 0}x Repaired</span>
                                        </td>
                                        <td className="table-cell text-surface-300 text-xs font-medium whitespace-nowrap">{item.data?.department || '-'}</td>
                                        <td className="table-cell">{formatDate(String(item.data?.maintenance_start_date || item.updated_at))}</td>
                                        <td className="table-cell font-medium text-surface-200">{getDeadline(String(item.data?.maintenance_start_date || item.updated_at))}</td>
                                        <td className="table-cell">{getStatusBar(String(item.data?.maintenance_start_date || item.updated_at))}</td>
                                        <td className="table-cell">
                                            <div className="flex items-center justify-center gap-1">
                                                <button
                                                    onClick={() => {
                                                        const cat = categories.find(c => c.id === item.category_id);
                                                        if (cat) setDetailItem({ item, category: cat });
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all text-xs font-medium"
                                                    title="View Details"
                                                >
                                                    <Eye className="w-3.5 h-3.5" /> Details
                                                </button>
                                                <button
                                                    onClick={() => setActionModal({ item, status: 'active', condition: 'good' })}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 transition-all text-xs font-medium whitespace-nowrap"
                                                    title="Repair Finished"
                                                >
                                                    <CheckCircle className="w-3.5 h-3.5" /> Done
                                                </button>
                                                <button
                                                    onClick={() => setActionModal({ item, status: 'disposed', condition: 'broken' })}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-all text-xs font-medium whitespace-nowrap"
                                                    title="Dismantle (Moved to Disposed)"
                                                >
                                                    <XCircle className="w-3.5 h-3.5" /> Dismantle
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {detailItem && (
                <HardwareDetail
                    item={detailItem.item}
                    category={detailItem.category}
                    onClose={() => setDetailItem(null)}
                    onEdit={() => setDetailItem(null)}
                    onDelete={() => setDetailItem(null)}
                    readOnly={true}
                />
            )}

            {mounted && actionModal && createPortal(
                <div className="modal-overlay print:hidden" onClick={(e) => e.target === e.currentTarget && setActionModal(null)}>
                    <div className="modal-content p-6 w-full max-w-md mx-auto relative flex flex-col">
                        <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                            {actionModal.status === 'active' ? <CheckCircle className="text-emerald-400 w-5 h-5" /> : <XCircle className="text-red-400 w-5 h-5" />}
                            <span className="text-surface-100">{actionModal.status === 'active' ? 'Confirm Repair Done' : 'Confirm Total Breakage'}</span>
                        </h3>
                        <p className="text-sm text-surface-400 mb-5 leading-relaxed">
                            Please write down the constraints/analysis related to asset <code className="text-primary-300 font-bold bg-primary-900/30 px-1.5 py-0.5 rounded whitespace-nowrap">{actionModal.item.asset_number}</code>
                            {" "}as proof on the handover letter / maintenance report.
                        </p>

                        <div className="mb-6 flex-1">
                            <label className="text-sm font-semibold text-surface-300 mb-2 block">Job Notes / Damage Analysis</label>
                            <textarea
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="Example: Replaced the power IC component, device works..."
                                className="textarea-field min-h-[120px]"
                                autoFocus
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 mt-auto">
                            <button
                                onClick={() => { setActionModal(null); setReason(''); }}
                                className="px-4 py-2 bg-surface-800 text-surface-300 rounded-lg text-xs font-bold hover:bg-surface-700 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={preparePrint}
                                disabled={!reason.trim()}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${actionModal.status === 'active' ? 'bg-emerald-500 text-surface-950 hover:bg-emerald-400 focus:ring-4 focus:ring-emerald-500/20' : 'bg-red-500 text-white hover:bg-red-400 focus:ring-4 focus:ring-red-500/20'} disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2`}
                            >
                                <FileText className="w-4 h-4" /> Open Print View
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {mounted && printData && createPortal(
                <div className="modal-overlay print:!bg-transparent print:!p-0 print:!block" onClick={(e) => e.target === e.currentTarget && setPrintData(null)}>
                    <style dangerouslySetInnerHTML={{
                        __html: `
                        @media print {
                            body * { visibility: hidden !important; }
                            
                            /* Reset modal wrappers so they don't clip the absolute paper */
                            .modal-overlay, .modal-content, .modal-body {
                                position: static !important;
                                overflow: visible !important;
                                transform: none !important;
                                max-height: none !important;
                                height: auto !important;
                                background: transparent !important;
                                border: none !important;
                                box-shadow: none !important;
                                padding: 0 !important;
                            }
                            
                            .print-section, .print-section * { visibility: visible !important; }
                            .print-section { 
                                position: absolute !important; 
                                left: 0 !important; 
                                top: 0 !important; 
                                width: 100% !important; 
                                height: auto !important;
                                min-height: auto !important;
                                padding: 0 !important;
                                margin: 0 !important;
                                overflow: visible !important;
                                box-shadow: none !important;
                                background-color: white !important;
                                color: black !important;
                                max-height: none !important;
                                border-radius: 0 !important;
                                display: block !important;
                            }
                            .no-print { display: none !important; }
                        }
                    `}} />

                    {/* Modal Form Layout strictly matching HardwareForm */}
                    <div className="modal-content max-w-4xl w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '85vh' }}>

                        {/* Header */}
                        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40 no-print">
                            <div>
                                <h2 className="text-lg font-semibold text-surface-100">Document Preview</h2>
                                <p className="text-xs text-surface-500 mt-0.5">Hardware Asset Management System</p>
                            </div>
                            <button onClick={() => setPrintData(null)} disabled={isSubmitting} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors disabled:opacity-50">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Body (Scrollable container for the paper) */}
                        <div className="modal-body p-6 sm:p-8 flex-1 overflow-y-auto bg-surface-950/20" style={{ minHeight: 0 }}>
                            {/* The Paper Document */}
                            <div className="bg-white text-black p-8 sm:p-12 mx-auto w-full max-w-3xl min-h-[297mm] print:min-h-0 h-auto print-section relative flex flex-col shadow-2xl">

                                {/* Surat Content */}
                                <div className="border-b-[3px] border-black pb-4 mb-8 text-center pt-2">
                                    <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wider">Maintenance Report</h1>
                                    <p className="text-sm font-semibold text-gray-600 mt-1">Hardware Asset Management System</p>
                                </div>

                                <div className="space-y-5 text-sm sm:text-base leading-relaxed mb-10 text-justify print:mb-4">
                                    <p>
                                        Today, on <strong>{new Date(printData.date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>, checking, analysis, and/or repairs (maintenance) have been performed on the device with the following identity details:
                                    </p>

                                    <table className="w-full text-left border-collapse my-6 text-sm">
                                        <tbody>
                                            <tr>
                                                <th className="py-3 px-4 w-1/3 bg-gray-100 border border-gray-300 font-bold uppercase tracking-wider">Asset Number</th>
                                                <td className="py-3 px-4 border border-gray-300 font-mono font-bold text-gray-800">{printData.item.asset_number}</td>
                                            </tr>
                                            <tr>
                                                <th className="py-3 px-4 w-1/3 bg-gray-100 border border-gray-300 font-bold uppercase tracking-wider">Category / Division</th>
                                                <td className="py-3 px-4 border border-gray-300 font-semibold">{printData.item.category_name}</td>
                                            </tr>
                                            <tr>
                                                <th className="py-3 px-4 w-1/3 bg-gray-100 border border-gray-300 font-bold uppercase tracking-wider">Maintenance Result</th>
                                                <td className={`py-3 px-4 border border-gray-300 font-bold ${printData.status === 'active' ? 'text-green-700' : 'text-red-700'}`}>
                                                    {printData.status === 'active' ? '☑ REPAIR FINISHED (ACTIVE AGAIN)' : '☒ TOTALLY BROKEN (DISPOSED)'}
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>

                                    <div className="bg-gray-50 border border-gray-300 p-5 rounded mt-6">
                                        <h3 className="font-bold border-b border-gray-300 pb-2 mb-3 block text-gray-800">Technician Notes / Issue Analysis:</h3>
                                        <p className="whitespace-pre-wrap italic text-gray-700">&quot;{printData.reason}&quot;</p>
                                    </div>

                                    <p className="mt-6">
                                        This report is made truthfully according to the actual state of the device, to be used and archived properly. All subsequent actions after this status determination are subject to applicable management policies.
                                    </p>
                                </div>

                                <div className="mt-8 flex justify-between px-4 sm:px-12 text-sm sm:text-base">
                                    <div className="text-center">
                                        <p className="mb-20 text-gray-600">Acknowledged by,</p>
                                        <p className="font-bold underline tracking-wide">Management</p>
                                        <p className="text-xs text-gray-500 mt-1">Signature / Stamp</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="mb-20 text-gray-600">Executed by,</p>
                                        <p className="font-bold underline tracking-wide">IT Dept / Technician</p>
                                        <p className="text-xs text-gray-500 mt-1">Signature / Name</p>
                                    </div>
                                </div>

                                {/* Footer decorative */}
                                <div className="mt-16 pt-4 border-t border-gray-300 text-center text-[10px] text-gray-400 no-print">
                                    -- This document was automatically generated by the IT Asset Management System --
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="modal-footer flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-700/30 bg-surface-900/50 no-print">
                            <button type="button" onClick={() => setPrintData(null)} disabled={isSubmitting} className="btn-secondary">
                                Cancel
                            </button>
                            <button type="button" onClick={handlePrintAndSave} disabled={isSubmitting} className="btn-primary flex items-center gap-2">
                                <Printer className="w-4 h-4" /> {isSubmitting ? 'Processing...' : 'Print & Save Document'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Floating Toast Notification */}
            {mounted && showToast && alertItems.length > 0 && createPortal(
                <div className="fixed bottom-6 right-6 z-50 animate-fade-in flex flex-col gap-2 max-w-sm w-full no-print">
                    <div className="bg-surface-900 border border-red-500/30 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.5)] overflow-hidden">
                        <div className="bg-red-500/10 px-4 py-3 flex items-start justify-between border-b border-red-500/20">
                            <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                                <AlertCircle className="w-4 h-4 animate-pulse" />
                                Incoming Message (System Warning)
                            </div>
                            <button onClick={() => setShowToast(false)} className="text-surface-400 hover:text-white transition-colors">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-4 bg-surface-800/50 backdrop-blur-sm">
                            <p className="text-sm text-surface-200 leading-relaxed">
                                There are <strong className="text-red-400">{alertItems.length} Assets</strong> that have passed their reporting date and are unhandled.
                            </p>
                            <ul className="text-xs text-surface-400 mt-2 font-mono bg-surface-950 p-2.5 rounded-lg max-h-32 overflow-y-auto custom-scrollbar space-y-1">
                                {alertItems.map(i => (
                                    <li key={i.id} className="flex flex-col">
                                        <span className="text-red-300 font-bold">{i.asset_number}</span>
                                    </li>
                                ))}
                            </ul>
                            <button onClick={() => setShowToast(false)} className="mt-4 w-full py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-lg text-xs font-bold transition-colors">
                                Got it
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
