'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Tag, Plus, Search, Filter, Package, AlertTriangle, TrendingDown, TrendingUp, ArrowLeftRight, RotateCcw, X, Edit, Trash2, Eye, Printer, ChevronDown, ChevronUp, Download, BarChart3 } from 'lucide-react';
import type { Ribbon as RibbonType, RibbonConsumption } from '@/lib/types';
import { exportToExcel } from '@/lib/exportExcel';

type TabType = 'inventory' | 'consumption' | 'analytics';

interface RibbonStats {
    totalRibbons: number;
    totalStock: number;
    lowStockCount: number;
    totalConsumption: number;
}

interface SummaryByRibbon {
    id: number; name: string; ribbon_type: string; stock_quantity: number;
    total_issued: number; total_consumed: number; total_returned: number;
}

interface SummaryByPrinter {
    printer_name: string; transaction_count: number; total_used: number;
}

export default function RibbonConsumptionPage() {
    const [activeTab, setActiveTab] = useState<TabType>('inventory');
    const [ribbons, setRibbons] = useState<RibbonType[]>([]);
    const [stats, setStats] = useState<RibbonStats>({ totalRibbons: 0, totalStock: 0, lowStockCount: 0, totalConsumption: 0 });
    const [consumptionRecords, setConsumptionRecords] = useState<RibbonConsumption[]>([]);
    const [consumptionTotal, setConsumptionTotal] = useState(0);
    const [summaryByRibbon, setSummaryByRibbon] = useState<SummaryByRibbon[]>([]);
    const [summaryByPrinter, setSummaryByPrinter] = useState<SummaryByPrinter[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterAction, setFilterAction] = useState('');
    const [showLowStock, setShowLowStock] = useState(false);
    const [departments, setDepartments] = useState<string[]>([]);

    // Modals
    const [showRibbonForm, setShowRibbonForm] = useState(false);
    const [editingRibbon, setEditingRibbon] = useState<RibbonType | null>(null);
    const [showConsumptionForm, setShowConsumptionForm] = useState(false);
    const [selectedRibbon, setSelectedRibbon] = useState<RibbonType | null>(null);
    const [showDetail, setShowDetail] = useState<RibbonType | null>(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState<RibbonType | null>(null);
    const [mounted, setMounted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form states
    const [form, setForm] = useState({
        name: '', ribbon_type: 'Wax' as 'Wax' | 'Resin' | 'Wax-Resin',
        transfer_type: 'Thermal Transfer', width_mm: 110, length_m: 300,
        is_scratch_resistant: false, compatible_printers: '' as string,
        stock_quantity: 0, min_stock: 5, unit_price: 0, supplier: '', notes: ''
    });

    const [consumeForm, setConsumeForm] = useState({
        ribbon_id: 0, action_type: 'consumption' as 'issue' | 'consumption' | 'return' | 'adjustment',
        quantity: 1, printer_name: '', production_line: '', department: '', operator_name: '', notes: ''
    });

    useEffect(() => { setMounted(true); }, []);

    const fetchRibbons = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (search) params.set('search', search);
            if (filterType) params.set('ribbon_type', filterType);
            if (showLowStock) params.set('low_stock', 'true');

            const res = await fetch(`/api/ribbons?${params}`);
            if (res.ok) {
                const data = await res.json();
                setRibbons(data.ribbons);
                setStats(data.stats);
            }
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [search, filterType, showLowStock]);

    const fetchConsumption = useCallback(async () => {
        try {
            const params = new URLSearchParams();
            if (search) params.set('search', search);
            if (filterAction) params.set('action_type', filterAction);

            const res = await fetch(`/api/ribbons/consumption?${params}`);
            if (res.ok) {
                const data = await res.json();
                setConsumptionRecords(data.records);
                setConsumptionTotal(data.total);
                setSummaryByRibbon(data.summaryByRibbon);
                setSummaryByPrinter(data.summaryByPrinter);
            }
        } catch (e) { console.error(e); }
    }, [search, filterAction]);

    const fetchDepartments = async () => {
        try { const r = await fetch('/api/departments'); if (r.ok) setDepartments(await r.json()); } catch (e) { /* ignore */ }
    };

    useEffect(() => { fetchRibbons(); fetchConsumption(); fetchDepartments(); }, []);
    useEffect(() => { fetchRibbons(); }, [search, filterType, showLowStock, fetchRibbons]);
    useEffect(() => { fetchConsumption(); }, [search, filterAction, fetchConsumption]);

    const resetForm = () => {
        setForm({ name: '', ribbon_type: 'Wax', transfer_type: 'Thermal Transfer', width_mm: 110, length_m: 300, is_scratch_resistant: false, compatible_printers: '', stock_quantity: 0, min_stock: 5, unit_price: 0, supplier: '', notes: '' });
        setEditingRibbon(null);
    };

    const openEdit = (r: RibbonType) => {
        setEditingRibbon(r);
        setForm({
            name: r.name, ribbon_type: r.ribbon_type, transfer_type: r.transfer_type,
            width_mm: r.width_mm, length_m: r.length_m, is_scratch_resistant: r.is_scratch_resistant,
            compatible_printers: r.compatible_printers.join(', '), stock_quantity: r.stock_quantity,
            min_stock: r.min_stock, unit_price: r.unit_price, supplier: r.supplier, notes: r.notes
        });
        setShowRibbonForm(true);
    };

    const handleSaveRibbon = async () => {
        if (!form.name.trim()) return;
        setIsSubmitting(true);
        try {
            const payload = {
                ...form,
                compatible_printers: form.compatible_printers.split(',').map(s => s.trim()).filter(Boolean)
            };

            const url = editingRibbon ? `/api/ribbons/${editingRibbon.id}` : '/api/ribbons';
            const method = editingRibbon ? 'PUT' : 'POST';

            const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            if (res.ok) {
                setShowRibbonForm(false);
                resetForm();
                fetchRibbons();
                fetchConsumption();
            }
        } catch (e) { console.error(e); }
        finally { setIsSubmitting(false); }
    };

    const handleDeleteRibbon = async () => {
        if (!showDeleteConfirm) return;
        setIsSubmitting(true);
        try {
            const res = await fetch(`/api/ribbons/${showDeleteConfirm.id}`, { method: 'DELETE' });
            if (res.ok) {
                setShowDeleteConfirm(null);
                fetchRibbons();
                fetchConsumption();
            }
        } catch (e) { console.error(e); }
        finally { setIsSubmitting(false); }
    };

    const handleRecordConsumption = async () => {
        if (!consumeForm.ribbon_id || consumeForm.quantity <= 0) return;
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/ribbons/consumption', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(consumeForm)
            });
            if (res.ok) {
                setShowConsumptionForm(false);
                setConsumeForm({ ribbon_id: 0, action_type: 'consumption', quantity: 1, printer_name: '', production_line: '', department: '', operator_name: '', notes: '' });
                fetchRibbons();
                fetchConsumption();
            } else {
                const err = await res.json();
                alert(err.error || 'Failed');
            }
        } catch (e) { console.error(e); }
        finally { setIsSubmitting(false); }
    };

    const openConsumeFor = (ribbon: RibbonType, actionType: 'issue' | 'consumption' | 'return' = 'consumption') => {
        setConsumeForm({ ...consumeForm, ribbon_id: ribbon.id, action_type: actionType, quantity: 1 });
        setSelectedRibbon(ribbon);
        setShowConsumptionForm(true);
    };

    const handleExportExcel = async () => {
        if (!consumptionRecords.length) return;
        const fmt = (d: string) => new Date(d).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
        const actionLabel = (a: string) => ({ issue: 'Issue', consumption: 'Consumption', return: 'Return', adjustment: 'Adjustment' }[a] || a);
        await exportToExcel({
            title: 'Ribbon Consumption',
            filename: 'Ribbon-Consumption',
            statusColumn: 'action_type',
            columns: [
                { header: 'Ribbon Name', key: 'ribbon_name', width: 25 },
                { header: 'Type', key: 'ribbon_type', width: 14 },
                { header: 'Action', key: 'action_type', width: 14 },
                { header: 'Qty', key: 'quantity', width: 8 },
                { header: 'Printer', key: 'printer_name', width: 20 },
                { header: 'Production Line', key: 'production_line', width: 18 },
                { header: 'Department', key: 'department', width: 16 },
                { header: 'Operator', key: 'operator_name', width: 16 },
                { header: 'Notes', key: 'notes', width: 25 },
                { header: 'Date', key: 'date', width: 22 },
            ],
            data: consumptionRecords.map(r => ({
                ribbon_name: r.ribbon_name || '-',
                ribbon_type: r.ribbon_type || '-',
                action_type: actionLabel(r.action_type),
                quantity: r.quantity,
                printer_name: r.printer_name || '-',
                production_line: r.production_line || '-',
                department: r.department || '-',
                operator_name: r.operator_name || '-',
                notes: r.notes || '-',
                date: fmt(r.created_at),
            }))
        });
    };

    const getStockColor = (r: RibbonType) => {
        if (r.stock_quantity <= 0) return 'text-red-400';
        if (r.stock_quantity <= r.min_stock) return 'text-amber-400';
        return 'text-emerald-400';
    };

    const getTypeColor = (t: string) => {
        if (t === 'Wax') return 'bg-blue-500/15 text-blue-300 border-blue-500/25';
        if (t === 'Resin') return 'bg-purple-500/15 text-purple-300 border-purple-500/25';
        return 'bg-teal-500/15 text-teal-300 border-teal-500/25';
    };

    const getActionColor = (a: string) => {
        switch (a) {
            case 'issue': return 'bg-amber-500/15 text-amber-300 border-amber-500/25';
            case 'consumption': return 'bg-red-500/15 text-red-300 border-red-500/25';
            case 'return': return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25';
            case 'adjustment': return 'bg-sky-500/15 text-sky-300 border-sky-500/25';
            default: return 'bg-surface-700 text-surface-300';
        }
    };

    const getActionIcon = (a: string) => {
        switch (a) {
            case 'issue': return <TrendingDown className="w-3.5 h-3.5" />;
            case 'consumption': return <TrendingDown className="w-3.5 h-3.5" />;
            case 'return': return <TrendingUp className="w-3.5 h-3.5" />;
            case 'adjustment': return <ArrowLeftRight className="w-3.5 h-3.5" />;
            default: return null;
        }
    };

    const formatDate = (d: string) => new Date(d).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

    const tabItems = [
        { key: 'inventory' as TabType, label: 'Inventory', icon: <Package className="w-4 h-4" />, count: stats.totalRibbons },
        { key: 'consumption' as TabType, label: 'History', icon: <RotateCcw className="w-4 h-4" />, count: consumptionTotal },
        { key: 'analytics' as TabType, label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    ];

    return (
        <div className="space-y-6 animate-fade-in relative z-10 w-full max-w-full overflow-hidden">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl page-title flex items-center gap-3">
                        <Tag className="w-8 h-8 text-primary-400" /> Ribbon Consumption
                    </h1>
                    <p className="text-sm text-surface-400 mt-2">Track and manage ribbon inventory, usage, and consumption per printer.</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => { resetForm(); setShowRibbonForm(true); }} className="btn-primary shrink-0">
                        <Plus className="w-4 h-4" /> Add Ribbon
                    </button>
                    <button onClick={() => { setConsumeForm({ ...consumeForm, ribbon_id: 0 }); setSelectedRibbon(null); setShowConsumptionForm(true); }} className="btn-secondary shrink-0">
                        <TrendingDown className="w-4 h-4" /> Record Usage
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="glass-card p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-surface-400 uppercase tracking-wider">Total Types</span>
                        <Package className="w-4 h-4 text-primary-400" />
                    </div>
                    <p className="text-2xl font-black text-surface-100">{stats.totalRibbons}</p>
                </div>
                <div className="glass-card p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-surface-400 uppercase tracking-wider">Total Stock</span>
                        <Tag className="w-4 h-4 text-emerald-400" />
                    </div>
                    <p className="text-2xl font-black text-emerald-400">{stats.totalStock}</p>
                </div>
                <div className="glass-card p-4 cursor-pointer hover:border-amber-500/30 transition-colors" onClick={() => { setShowLowStock(!showLowStock); setActiveTab('inventory'); }}>
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-surface-400 uppercase tracking-wider">Low Stock</span>
                        <AlertTriangle className={`w-4 h-4 ${stats.lowStockCount > 0 ? 'text-amber-400 animate-pulse' : 'text-surface-500'}`} />
                    </div>
                    <p className={`text-2xl font-black ${stats.lowStockCount > 0 ? 'text-amber-400' : 'text-surface-300'}`}>{stats.lowStockCount}</p>
                </div>
                <div className="glass-card p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-surface-400 uppercase tracking-wider">Total Used</span>
                        <TrendingDown className="w-4 h-4 text-red-400" />
                    </div>
                    <p className="text-2xl font-black text-red-400">{stats.totalConsumption}</p>
                </div>
            </div>

            {/* Low stock alert */}
            {stats.lowStockCount > 0 && (
                <div className="glass-card border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                        <p className="text-sm font-semibold text-amber-300">Warning: {stats.lowStockCount} ribbon type(s) at or below minimum stock level!</p>
                        <p className="text-xs text-amber-400/70 mt-0.5">Click &quot;Low Stock&quot; card above to filter, or record new stock arrivals.</p>
                    </div>
                </div>
            )}

            {/* Tabs */}
            <div className="glass-card p-1 flex gap-1 overflow-x-auto">
                {tabItems.map(tab => (
                    <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${activeTab === tab.key ? 'bg-primary-500/20 text-primary-300 shadow-lg' : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800/50'}`}>
                        {tab.icon} {tab.label}
                        {tab.count !== undefined && <span className={`text-xs px-1.5 py-0.5 rounded-full ${activeTab === tab.key ? 'bg-primary-500/30 text-primary-200' : 'bg-surface-700 text-surface-400'}`}>{tab.count}</span>}
                    </button>
                ))}
            </div>

            {/* Search & Filters */}
            <div className="glass-card p-3 sm:p-4">
                <div className="flex items-center gap-2">
                    <div className="relative flex-[2] min-w-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-400 pointer-events-none" />
                        <input type="text" placeholder="Search ribbons, printers, operators..." value={search}
                            onChange={(e) => setSearch(e.target.value)} className="input-field w-full !pl-9 text-xs" />
                    </div>
                    {activeTab === 'inventory' && (
                        <div className="relative flex-1 min-w-0">
                            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500 pointer-events-none" />
                            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="select-field !pl-9 text-xs w-full">
                                <option value="">All Types</option>
                                <option value="Wax">Wax</option>
                                <option value="Resin">Resin</option>
                                <option value="Wax-Resin">Wax-Resin</option>
                            </select>
                        </div>
                    )}
                    {activeTab === 'consumption' && (
                        <>
                            <div className="relative flex-1 min-w-0">
                                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500 pointer-events-none" />
                                <select value={filterAction} onChange={(e) => setFilterAction(e.target.value)} className="select-field !pl-9 text-xs w-full">
                                    <option value="">All Actions</option>
                                    <option value="issue">Issue</option>
                                    <option value="consumption">Consumption</option>
                                    <option value="return">Return</option>
                                    <option value="adjustment">Adjustment</option>
                                </select>
                            </div>
                            <button onClick={handleExportExcel} className="btn-secondary shrink-0 text-xs py-2">
                                <Download className="w-3.5 h-3.5" /> Export
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* ==================== INVENTORY TAB ==================== */}
            {activeTab === 'inventory' && (
                <div className="glass-card overflow-hidden">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="w-8 h-8 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
                        </div>
                    ) : ribbons.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                            <Tag className="w-12 h-12 text-surface-600 mb-3" />
                            <h3 className="text-surface-200 font-medium">No ribbons found</h3>
                            <p className="text-sm text-surface-400 mt-1">Add your first ribbon to start tracking inventory.</p>
                            <button onClick={() => { resetForm(); setShowRibbonForm(true); }} className="btn-primary mt-4">
                                <Plus className="w-4 h-4" /> Add Ribbon
                            </button>
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-surface-700/50">
                                    <th className="table-header whitespace-nowrap">Ribbon Name</th>
                                    <th className="table-header whitespace-nowrap">Type</th>
                                    <th className="table-header whitespace-nowrap">Size (W×L)</th>
                                    <th className="table-header whitespace-nowrap">Scratch Res.</th>
                                    <th className="table-header whitespace-nowrap">Printers</th>
                                    <th className="table-header whitespace-nowrap text-center">Stock</th>
                                    <th className="table-header whitespace-nowrap text-center">Min</th>
                                    <th className="table-header whitespace-nowrap text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-surface-700/30">
                                {ribbons.map(r => (
                                    <tr key={r.id} className="hover:bg-surface-800/30 transition-colors group">
                                        <td className="table-cell">
                                            <div className="font-semibold text-surface-100 text-sm">{r.name}</div>
                                            {r.supplier && <div className="text-[10px] text-surface-500 mt-0.5">{r.supplier}</div>}
                                        </td>
                                        <td className="table-cell">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${getTypeColor(r.ribbon_type)}`}>
                                                {r.ribbon_type}
                                            </span>
                                        </td>
                                        <td className="table-cell text-surface-300 text-xs font-mono">{r.width_mm}mm × {r.length_m}m</td>
                                        <td className="table-cell">
                                            <span className={`text-xs font-semibold ${r.is_scratch_resistant ? 'text-emerald-400' : 'text-surface-500'}`}>
                                                {r.is_scratch_resistant ? '✓ Yes' : '✗ No'}
                                            </span>
                                        </td>
                                        <td className="table-cell">
                                            <div className="flex flex-wrap gap-1 max-w-[200px]">
                                                {r.compatible_printers.length > 0 ? r.compatible_printers.slice(0, 2).map((p: string, i: number) => (
                                                    <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-surface-800 text-surface-300 border border-surface-700">{p}</span>
                                                )) : <span className="text-xs text-surface-500">-</span>}
                                                {r.compatible_printers.length > 2 && <span className="text-[10px] text-surface-500">+{r.compatible_printers.length - 2}</span>}
                                            </div>
                                        </td>
                                        <td className="table-cell text-center">
                                            <span className={`text-lg font-black ${getStockColor(r)}`}>{r.stock_quantity}</span>
                                            {r.stock_quantity <= r.min_stock && r.stock_quantity > 0 && <AlertTriangle className="w-3 h-3 text-amber-400 inline ml-1 mb-1" />}
                                            {r.stock_quantity <= 0 && <AlertTriangle className="w-3 h-3 text-red-400 inline ml-1 mb-1 animate-pulse" />}
                                        </td>
                                        <td className="table-cell text-center text-surface-500 text-xs">{r.min_stock}</td>
                                        <td className="table-cell">
                                            <div className="flex items-center justify-center gap-1">
                                                <button onClick={() => setShowDetail(r)} className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all text-[11px] font-medium" title="Details">
                                                    <Eye className="w-3 h-3" />
                                                </button>
                                                <button onClick={() => openConsumeFor(r)} className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-all text-[11px] font-medium" title="Use">
                                                    <TrendingDown className="w-3 h-3" />
                                                </button>
                                                <button onClick={() => openConsumeFor(r, 'return')} className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 transition-all text-[11px] font-medium" title="Return">
                                                    <TrendingUp className="w-3 h-3" />
                                                </button>
                                                <button onClick={() => openEdit(r)} className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 transition-all text-[11px] font-medium" title="Edit">
                                                    <Edit className="w-3 h-3" />
                                                </button>
                                                <button onClick={() => setShowDeleteConfirm(r)} className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-all text-[11px] font-medium" title="Delete">
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {/* ==================== CONSUMPTION TAB ==================== */}
            {activeTab === 'consumption' && (
                <div className="glass-card overflow-hidden">
                    {consumptionRecords.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                            <RotateCcw className="w-12 h-12 text-surface-600 mb-3" />
                            <h3 className="text-surface-200 font-medium">No consumption records</h3>
                            <p className="text-sm text-surface-400 mt-1">Record ribbon usage to see history here.</p>
                        </div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-surface-700/50">
                                    <th className="table-header whitespace-nowrap">Date</th>
                                    <th className="table-header whitespace-nowrap">Ribbon</th>
                                    <th className="table-header whitespace-nowrap">Action</th>
                                    <th className="table-header whitespace-nowrap text-center">Qty</th>
                                    <th className="table-header whitespace-nowrap">Printer</th>
                                    <th className="table-header whitespace-nowrap">Line</th>
                                    <th className="table-header whitespace-nowrap">Operator</th>
                                    <th className="table-header whitespace-nowrap">Notes</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-surface-700/30">
                                {consumptionRecords.map(rec => (
                                    <tr key={rec.id} className="hover:bg-surface-800/30 transition-colors">
                                        <td className="table-cell text-xs text-surface-300 whitespace-nowrap">{formatDate(rec.created_at)}</td>
                                        <td className="table-cell">
                                            <div className="text-sm font-semibold text-surface-100">{rec.ribbon_name}</div>
                                            <div className="text-[10px] text-surface-500">{rec.ribbon_type}</div>
                                        </td>
                                        <td className="table-cell">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${getActionColor(rec.action_type)}`}>
                                                {getActionIcon(rec.action_type)} {rec.action_type.charAt(0).toUpperCase() + rec.action_type.slice(1)}
                                            </span>
                                        </td>
                                        <td className="table-cell text-center">
                                            <span className={`text-sm font-bold ${rec.action_type === 'return' ? 'text-emerald-400' : rec.action_type === 'adjustment' ? 'text-sky-400' : 'text-red-400'}`}>
                                                {rec.action_type === 'return' ? '+' : rec.action_type === 'adjustment' ? '=' : '-'}{rec.quantity}
                                            </span>
                                        </td>
                                        <td className="table-cell text-xs text-surface-300">{rec.printer_name || '-'}</td>
                                        <td className="table-cell text-xs text-surface-300">{rec.production_line || '-'}</td>
                                        <td className="table-cell text-xs text-surface-300">{rec.operator_name || '-'}</td>
                                        <td className="table-cell text-xs text-surface-400 max-w-[200px] truncate">{rec.notes || '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {/* ==================== ANALYTICS TAB ==================== */}
            {activeTab === 'analytics' && (
                <div className="space-y-6">
                    {/* Summary by Ribbon */}
                    <div className="glass-card overflow-hidden">
                        <div className="px-5 py-4 border-b border-surface-700/50">
                            <h3 className="text-sm font-bold text-surface-200 flex items-center gap-2">
                                <Package className="w-4 h-4 text-primary-400" /> Consumption Summary by Ribbon
                            </h3>
                        </div>
                        {summaryByRibbon.length === 0 ? (
                            <div className="p-8 text-center text-surface-500 text-sm">No data available</div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-surface-700/50">
                                        <th className="table-header">Ribbon Name</th>
                                        <th className="table-header">Type</th>
                                        <th className="table-header text-center">Stock</th>
                                        <th className="table-header text-center">Issued</th>
                                        <th className="table-header text-center">Consumed</th>
                                        <th className="table-header text-center">Returned</th>
                                        <th className="table-header text-center">Net Usage</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-surface-700/30">
                                    {summaryByRibbon.map(s => (
                                        <tr key={s.id} className="hover:bg-surface-800/30 transition-colors">
                                            <td className="table-cell font-semibold text-surface-100 text-sm">{s.name}</td>
                                            <td className="table-cell">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${getTypeColor(s.ribbon_type)}`}>{s.ribbon_type}</span>
                                            </td>
                                            <td className="table-cell text-center font-bold text-surface-200">{s.stock_quantity}</td>
                                            <td className="table-cell text-center text-amber-400 font-semibold">{s.total_issued}</td>
                                            <td className="table-cell text-center text-red-400 font-semibold">{s.total_consumed}</td>
                                            <td className="table-cell text-center text-emerald-400 font-semibold">{s.total_returned}</td>
                                            <td className="table-cell text-center font-bold text-primary-400">{s.total_issued + s.total_consumed - s.total_returned}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* Summary by Printer */}
                    <div className="glass-card overflow-hidden">
                        <div className="px-5 py-4 border-b border-surface-700/50">
                            <h3 className="text-sm font-bold text-surface-200 flex items-center gap-2">
                                <Printer className="w-4 h-4 text-primary-400" /> Consumption Summary by Printer
                            </h3>
                        </div>
                        {summaryByPrinter.length === 0 ? (
                            <div className="p-8 text-center text-surface-500 text-sm">No data available</div>
                        ) : (
                            <div className="p-4 space-y-3">
                                {summaryByPrinter.map((p, i) => {
                                    const maxUsed = summaryByPrinter[0]?.total_used || 1;
                                    const pct = (p.total_used / maxUsed) * 100;
                                    return (
                                        <div key={i} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-sm">
                                                <span className="font-semibold text-surface-200 flex items-center gap-2">
                                                    <Printer className="w-3.5 h-3.5 text-surface-500" /> {p.printer_name}
                                                </span>
                                                <span className="text-xs text-surface-400">{p.total_used} rolls <span className="text-surface-600">·</span> {p.transaction_count} transactions</span>
                                            </div>
                                            <div className="w-full h-2 rounded-full bg-surface-800 overflow-hidden">
                                                <div className="h-full rounded-full bg-gradient-to-r from-primary-600 to-primary-400 transition-all duration-700" style={{ width: `${Math.max(3, pct)}%` }} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ==================== RIBBON FORM MODAL ==================== */}
            {mounted && showRibbonForm && createPortal(
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowRibbonForm(false)}>
                    <div className="modal-content max-w-2xl w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '85vh' }}>
                        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                            <div>
                                <h2 className="text-lg font-semibold text-surface-100">{editingRibbon ? 'Edit Ribbon' : 'Add New Ribbon'}</h2>
                                <p className="text-xs text-surface-500 mt-0.5">Manage ribbon inventory details</p>
                            </div>
                            <button onClick={() => { setShowRibbonForm(false); resetForm(); }} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 flex-1 overflow-y-auto space-y-4 custom-scrollbar">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2">
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Ribbon Name *</label>
                                    <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field w-full" placeholder="e.g., Wax Premium 110x300" />
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Ribbon Type *</label>
                                    <select value={form.ribbon_type} onChange={(e) => setForm({ ...form, ribbon_type: e.target.value as any })} className="select-field w-full">
                                        <option value="Wax">Wax</option>
                                        <option value="Resin">Resin</option>
                                        <option value="Wax-Resin">Wax-Resin</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Transfer Type</label>
                                    <select value={form.transfer_type} onChange={(e) => setForm({ ...form, transfer_type: e.target.value })} className="select-field w-full">
                                        <option value="Thermal Transfer">Thermal Transfer</option>
                                        <option value="Direct Thermal">Direct Thermal</option>
                                        <option value="Near Edge">Near Edge</option>
                                        <option value="Flat Head">Flat Head</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Width (mm)</label>
                                    <input type="number" value={form.width_mm} onChange={(e) => setForm({ ...form, width_mm: Number(e.target.value) })} className="input-field w-full" />
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Length (m)</label>
                                    <input type="number" value={form.length_m} onChange={(e) => setForm({ ...form, length_m: Number(e.target.value) })} className="input-field w-full" />
                                </div>

                                <div className="flex items-center gap-3">
                                    <input type="checkbox" id="scratchRes" checked={form.is_scratch_resistant} onChange={(e) => setForm({ ...form, is_scratch_resistant: e.target.checked })}
                                        className="rounded border-surface-600 bg-surface-800 text-primary-500 focus:ring-primary-500/50" />
                                    <label htmlFor="scratchRes" className="text-sm font-medium text-surface-300 cursor-pointer">Scratch Resistant</label>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Unit Price</label>
                                    <input type="number" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: Number(e.target.value) })} className="input-field w-full" placeholder="0" />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Compatible Printers</label>
                                    <input type="text" value={form.compatible_printers} onChange={(e) => setForm({ ...form, compatible_printers: e.target.value })} className="input-field w-full" placeholder="TSC MB340, Zebra ZT411, ... (comma separated)" />
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Initial Stock</label>
                                    <input type="number" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: Number(e.target.value) })} className="input-field w-full" />
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Min. Stock Alert</label>
                                    <input type="number" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: Number(e.target.value) })} className="input-field w-full" />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Supplier</label>
                                    <input type="text" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} className="input-field w-full" placeholder="e.g., PT Ribbon Supplier" />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Notes</label>
                                    <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="textarea-field min-h-[80px]" placeholder="Additional notes..." />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-700/30 bg-surface-900/50">
                            <button onClick={() => { setShowRibbonForm(false); resetForm(); }} className="btn-secondary">Cancel</button>
                            <button onClick={handleSaveRibbon} disabled={isSubmitting || !form.name.trim()} className="btn-primary disabled:opacity-50">
                                {isSubmitting ? 'Saving...' : editingRibbon ? 'Update Ribbon' : 'Add Ribbon'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ==================== CONSUMPTION FORM MODAL ==================== */}
            {mounted && showConsumptionForm && createPortal(
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowConsumptionForm(false)}>
                    <div className="modal-content max-w-lg w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '85vh' }}>
                        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                            <div>
                                <h2 className="text-lg font-semibold text-surface-100">Record Usage</h2>
                                <p className="text-xs text-surface-500 mt-0.5">
                                    {selectedRibbon ? `For: ${selectedRibbon.name} (Stock: ${selectedRibbon.stock_quantity})` : 'Select ribbon and record action'}
                                </p>
                            </div>
                            <button onClick={() => setShowConsumptionForm(false)} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 flex-1 overflow-y-auto space-y-4 custom-scrollbar">
                            {!selectedRibbon && (
                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Select Ribbon *</label>
                                    <select value={consumeForm.ribbon_id} onChange={(e) => {
                                        const rid = Number(e.target.value);
                                        setConsumeForm({ ...consumeForm, ribbon_id: rid });
                                        setSelectedRibbon(ribbons.find(r => r.id === rid) || null);
                                    }} className="select-field w-full">
                                        <option value={0}>-- Select Ribbon --</option>
                                        {ribbons.map(r => (
                                            <option key={r.id} value={r.id}>{r.name} (Stock: {r.stock_quantity})</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Action Type *</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {(['issue', 'consumption', 'return', 'adjustment'] as const).map(act => (
                                        <button key={act} onClick={() => setConsumeForm({ ...consumeForm, action_type: act })}
                                            className={`px-3 py-2.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-2 justify-center ${consumeForm.action_type === act ? getActionColor(act) + ' ring-2 ring-offset-1 ring-offset-surface-900' : 'bg-surface-800 text-surface-400 border-surface-700 hover:border-surface-500'}`}>
                                            {getActionIcon(act)}
                                            {act.charAt(0).toUpperCase() + act.slice(1)}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">
                                    {consumeForm.action_type === 'adjustment' ? 'New Stock Value *' : 'Quantity *'}
                                </label>
                                <input type="number" min={1} value={consumeForm.quantity} onChange={(e) => setConsumeForm({ ...consumeForm, quantity: Number(e.target.value) })} className="input-field w-full" />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Printer Name</label>
                                <input type="text" value={consumeForm.printer_name} onChange={(e) => setConsumeForm({ ...consumeForm, printer_name: e.target.value })} className="input-field w-full" placeholder="e.g., TSC MB340 - Line 1" />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Production Line</label>
                                    <input type="text" value={consumeForm.production_line} onChange={(e) => setConsumeForm({ ...consumeForm, production_line: e.target.value })} className="input-field w-full" placeholder="e.g., Line A" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Department</label>
                                    <select value={consumeForm.department} onChange={(e) => setConsumeForm({ ...consumeForm, department: e.target.value })} className="select-field w-full">
                                        <option value="">Select</option>
                                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Operator Name</label>
                                <input type="text" value={consumeForm.operator_name} onChange={(e) => setConsumeForm({ ...consumeForm, operator_name: e.target.value })} className="input-field w-full" placeholder="e.g., John Doe" />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-surface-400 uppercase tracking-wider mb-1.5 block">Notes</label>
                                <textarea value={consumeForm.notes} onChange={(e) => setConsumeForm({ ...consumeForm, notes: e.target.value })} className="textarea-field min-h-[70px]" placeholder="Additional info..." />
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-700/30 bg-surface-900/50">
                            <button onClick={() => setShowConsumptionForm(false)} className="btn-secondary">Cancel</button>
                            <button onClick={handleRecordConsumption} disabled={isSubmitting || !consumeForm.ribbon_id || consumeForm.quantity <= 0}
                                className="btn-primary disabled:opacity-50">
                                {isSubmitting ? 'Processing...' : 'Record'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ==================== DETAIL MODAL ==================== */}
            {mounted && showDetail && createPortal(
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowDetail(null)}>
                    <div className="modal-content max-w-lg w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '85vh' }}>
                        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                            <h2 className="text-lg font-semibold text-surface-100">Ribbon Details</h2>
                            <button onClick={() => setShowDetail(null)} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 flex-1 overflow-y-auto space-y-5 custom-scrollbar">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xl font-black text-surface-100">{showDetail.name}</h3>
                                <span className={`px-3 py-1 rounded-lg text-xs font-bold border ${getTypeColor(showDetail.ribbon_type)}`}>{showDetail.ribbon_type}</span>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                {[
                                    { label: 'Transfer Type', value: showDetail.transfer_type },
                                    { label: 'Size', value: `${showDetail.width_mm}mm × ${showDetail.length_m}m` },
                                    { label: 'Scratch Resistant', value: showDetail.is_scratch_resistant ? '✓ Yes' : '✗ No' },
                                    { label: 'Current Stock', value: showDetail.stock_quantity.toString(), color: getStockColor(showDetail) },
                                    { label: 'Min Stock Alert', value: showDetail.min_stock.toString() },
                                    { label: 'Unit Price', value: `Rp ${showDetail.unit_price.toLocaleString('en-US')}` },
                                    { label: 'Supplier', value: showDetail.supplier || '-' },
                                    { label: 'Created', value: formatDate(showDetail.created_at) },
                                ].map((item, i) => (
                                    <div key={i} className="space-y-1">
                                        <p className="text-[10px] font-bold text-surface-500 uppercase tracking-wider">{item.label}</p>
                                        <p className={`text-sm font-semibold ${item.color || 'text-surface-200'}`}>{item.value}</p>
                                    </div>
                                ))}
                            </div>

                            {showDetail.compatible_printers.length > 0 && (
                                <div className="space-y-2">
                                    <p className="text-[10px] font-bold text-surface-500 uppercase tracking-wider">Compatible Printers</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {showDetail.compatible_printers.map((p: string, i: number) => (
                                            <span key={i} className="px-2.5 py-1 rounded-lg bg-primary-500/10 text-primary-300 text-xs font-semibold border border-primary-500/20">
                                                <Printer className="w-3 h-3 inline mr-1" />{p}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {showDetail.notes && (
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-surface-500 uppercase tracking-wider">Notes</p>
                                    <p className="text-sm text-surface-300 bg-surface-800/50 p-3 rounded-lg border border-surface-700">{showDetail.notes}</p>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-700/30 bg-surface-900/50">
                            <button onClick={() => setShowDetail(null)} className="btn-secondary">Close</button>
                            <button onClick={() => { openEdit(showDetail); setShowDetail(null); }} className="btn-primary">
                                <Edit className="w-4 h-4" /> Edit
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ==================== DELETE CONFIRM ==================== */}
            {mounted && showDeleteConfirm && createPortal(
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowDeleteConfirm(null)}>
                    <div className="modal-content max-w-md w-full mx-auto p-6">
                        <h3 className="text-lg font-bold text-surface-100 mb-2 flex items-center gap-2">
                            <Trash2 className="w-5 h-5 text-red-400" /> Delete Ribbon
                        </h3>
                        <p className="text-sm text-surface-400 mb-6">
                            Are you sure you want to delete <strong className="text-surface-200">{showDeleteConfirm.name}</strong>? This will also delete all its consumption history. This action cannot be undone.
                        </p>
                        <div className="flex items-center justify-end gap-3">
                            <button onClick={() => setShowDeleteConfirm(null)} className="btn-secondary">Cancel</button>
                            <button onClick={handleDeleteRibbon} disabled={isSubmitting}
                                className="px-4 py-2 bg-red-500 text-white rounded-lg text-xs font-bold hover:bg-red-400 transition-colors disabled:opacity-50">
                                {isSubmitting ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
