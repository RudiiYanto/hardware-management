'use client';
import { useState, useEffect } from 'react';
import { Calendar, Search, Filter, Plus, CalendarCheck, Clock, CheckCircle, Trash2, X, Check, Download, Eye } from 'lucide-react';
import { createPortal } from 'react-dom';
import ConfirmModal from '@/components/ConfirmModal';

interface Schedule {
    id: number;
    department: string;
    task_name: string;
    reason: string;
    scheduled_date: string;
    status: string;
    notes: string;
    created_at: string;
    updated_at: string;
    asset_number?: string;
    repair_count?: number;
}

export default function SchedulesPage() {
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('newest');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [departments, setDepartments] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [confirmAction, setConfirmAction] = useState<{ type: 'complete' | 'delete'; id: number } | null>(null);
    const [viewDetailItem, setViewDetailItem] = useState<Schedule | null>(null);

    const [formData, setFormData] = useState({
        department: '',
        task_name: 'Routine Maintenance',
        reason: '',
        scheduled_date: '',
        notes: ''
    });
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setMounted(true);
        fetchData();
        fetchDepartments();
    }, []);

    const fetchDepartments = async () => {
        try { const r = await fetch('/api/departments'); if (r.ok) setDepartments(await r.json()); } catch (e) { console.error(e); }
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/schedules');
            if (res.ok) {
                const data = await res.json();
                setSchedules(data.schedules || []);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await fetch('/api/schedules', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    department: formData.department,
                    task_name: formData.task_name,
                    reason: formData.reason,
                    scheduled_date: formData.scheduled_date,
                    notes: formData.notes
                })
            });
            if (res.ok) {
                setModalOpen(false);
                fetchData();
                setFormData({ department: '', task_name: 'Routine Maintenance', reason: '', scheduled_date: '', notes: '' });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setSubmitting(false);
        }
    };

    const handleComplete = async (id: number) => {
        try {
            const res = await fetch(`/api/schedules/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'completed' })
            });
            if (res.ok) fetchData();
        } catch (e) { console.error(e); }
        setConfirmAction(null);
    };

    const handleDelete = async (id: number) => {
        try {
            const res = await fetch(`/api/schedules/${id}`, { method: 'DELETE' });
            if (res.ok) fetchData();
        } catch (e) { console.error(e); }
        setConfirmAction(null);
    };

    const handleConfirmAction = () => {
        if (!confirmAction) return;
        if (confirmAction.type === 'complete') handleComplete(confirmAction.id);
        else handleDelete(confirmAction.id);
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    const isOverdue = (dateStr: string, status: string) => {
        if (status === 'completed') return false;
        return new Date(dateStr).getTime() < new Date().getTime();
    };

    const filteredSchedules = schedules
        .filter(s =>
            (s.task_name.toLowerCase().includes(search.toLowerCase()) ||
                (s.department || '').toLowerCase().includes(search.toLowerCase()) ||
                (s.reason || '').toLowerCase().includes(search.toLowerCase())) &&
            (!filterDepartment || s.department === filterDepartment) &&
            (!filterStatus || s.status === filterStatus)
        )
        .sort((a, b) => {
            if (sort === 'newest') return new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime();
            if (sort === 'oldest') return new Date(b.scheduled_date).getTime() - new Date(a.scheduled_date).getTime();
            if (sort === 'dept_asc') return (a.department || '').localeCompare(b.department || '');
            if (sort === 'dept_desc') return (b.department || '').localeCompare(a.department || '');
            return 0;
        });

    const formatDateTime = (dateStr: string) => {
        return new Date(dateStr).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const handleExportCSV = async () => {
        if (!filteredSchedules.length) return;
        const { exportToExcel } = await import('@/lib/exportExcel');
        await exportToExcel({
            title: 'Maintenance Schedules',
            filename: 'Maintenance-Schedules',
            statusColumn: 'status',
            columns: [
                { header: 'Department', key: 'department', width: 16 },
                { header: 'Task Name', key: 'task_name', width: 22 },
                { header: 'Reason', key: 'reason', width: 26 },
                { header: 'Scheduled Date', key: 'scheduled_date', width: 18 },
                { header: 'Status', key: 'status', width: 12 },
                { header: 'Start Time', key: 'start_time', width: 22 },
                { header: 'Completed Time', key: 'completed_time', width: 22 },
                { header: 'Notes', key: 'notes', width: 26 },
            ],
            data: filteredSchedules.map(item => ({
                department: item.department || '-',
                task_name: item.task_name,
                reason: item.reason || '-',
                scheduled_date: formatDate(item.scheduled_date),
                status: item.status === 'completed' ? 'Completed' : 'Pending',
                start_time: formatDateTime(item.created_at),
                completed_time: item.status === 'completed' ? formatDateTime(item.updated_at) : '-',
                notes: item.notes || '-',
            }))
        });
    };

    return (
        <div className="space-y-6 animate-fade-in relative z-10 w-full max-w-full overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl page-title flex items-center gap-3">
                        <Calendar className="w-8 h-8 text-primary-400" /> Maintenance Schedules
                    </h1>
                    <p className="text-sm text-surface-400 mt-2">Manage maintenance schedules per department.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={handleExportCSV} className="btn-secondary shrink-0">
                        <Download className="w-4 h-4" /> Export
                    </button>
                </div>
            </div>

            <div className="glass-card p-3 sm:p-4">
                <div className="flex items-center gap-2">
                    <div className="relative flex-[2] min-w-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-400 pointer-events-none" />
                        <input type="text" placeholder="Search department, task, reason..." value={search}
                            onChange={(e) => setSearch(e.target.value)} className="input-field w-full !pl-9 text-xs" />
                    </div>
                    <div className="relative flex-1 min-w-0">
                        <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500 pointer-events-none" />
                        <select value={filterDepartment} onChange={(e) => setFilterDepartment(e.target.value)} className="select-field !pl-9 text-xs w-full">
                            <option value="">All Departments</option>
                            {departments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="select-field text-xs w-full">
                            <option value="">All Status</option>
                            <option value="pending">Pending</option>
                            <option value="completed">Completed</option>
                        </select>
                    </div>
                    <div className="flex-1 min-w-0">
                        <select value={sort} onChange={(e) => setSort(e.target.value)} className="select-field text-xs w-full">
                            <option value="newest">Nearest</option>
                            <option value="oldest">Oldest</option>
                            <option value="dept_asc">Department (A-Z)</option>
                            <option value="dept_desc">Department (Z-A)</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="glass-card overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="w-8 h-8 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
                    </div>
                ) : filteredSchedules.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                        <CalendarCheck className="w-12 h-12 text-surface-600/50 mb-3" />
                        <h3 className="text-surface-200 font-medium">No Schedules Yet!</h3>
                        <p className="text-sm text-surface-400 mt-1">Add maintenance schedules for departments.</p>
                        <button onClick={() => setModalOpen(true)} className="mt-4 text-primary-400 hover:text-primary-300 text-xs font-medium">Create your first schedule</button>
                    </div>
                ) : (
                    <div className="overflow-x-auto w-full pb-4 scrollbar-thin scrollbar-thumb-surface-700 scrollbar-track-transparent">
                        <table className="w-full text-left border-collapse min-w-[1200px]">
                            <thead>
                                <tr className="border-b border-surface-700/50">
                                    <th className="table-header whitespace-nowrap">Scheduled Date</th>
                                    <th className="table-header whitespace-nowrap">Asset Number</th>
                                    <th className="table-header whitespace-nowrap">Repair Log</th>
                                    <th className="table-header whitespace-nowrap">Department</th>
                                    <th className="table-header whitespace-nowrap">Task Name</th>
                                    <th className="table-header whitespace-nowrap">Reason</th>
                                    <th className="table-header whitespace-nowrap">Status</th>
                                    <th className="table-header whitespace-nowrap">Start Time</th>
                                    <th className="table-header whitespace-nowrap">Completed Time</th>
                                    <th className="table-header text-right whitespace-nowrap">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-surface-700/30">
                                {filteredSchedules.map(item => (
                                    <tr key={item.id} className="hover:bg-surface-800/30 transition-colors group">
                                        <td className="table-cell">
                                            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide ${isOverdue(item.scheduled_date, item.status) ? 'bg-red-500/10 text-red-500 border border-red-500/20' : item.status === 'completed' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-surface-800 text-surface-300 border border-surface-700/50'}`}>
                                                <Clock className="w-3.5 h-3.5" />
                                                {formatDate(item.scheduled_date)}
                                            </div>
                                        </td>
                                        <td className="table-cell">
                                            {item.asset_number ? <span className="inline-block px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-300 font-mono text-[11px] font-semibold border border-sky-500/20">{item.asset_number}</span> : '-'}
                                        </td>
                                        <td className="table-cell">
                                            {item.repair_count !== undefined && item.asset_number ? <span className="text-xs text-primary-400 font-semibold">{item.repair_count}x Maintenance</span> : '-'}
                                        </td>
                                        <td className="table-cell font-medium text-primary-300">{item.department || '-'}</td>
                                        <td className="table-cell text-surface-200">{item.task_name}</td>
                                        <td className="table-cell text-surface-400">{item.reason || '-'}</td>
                                        <td className="table-cell">
                                            {item.status === 'completed' ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Selesai</span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">Tertunda</span>
                                            )}
                                        </td>
                                        <td className="table-cell text-surface-500">{formatDateTime(item.created_at)}</td>
                                        <td className="table-cell text-surface-500">{item.status === 'completed' ? formatDateTime(item.updated_at) : '-'}</td>
                                        <td className="table-cell shrink-0">
                                            <div className="flex items-center justify-end gap-2">
                                                {item.status !== 'completed' && (
                                                    <button onClick={() => setConfirmAction({ type: 'complete', id: item.id })} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-800 text-surface-400 hover:text-emerald-400 hover:bg-emerald-500/10 border border-surface-700 hover:border-emerald-500/30 transition-all font-medium text-[11px]" title="Verify Completion">
                                                        <div className="w-3.5 h-3.5 rounded-sm border border-current flex items-center justify-center"><Check className="w-2.5 h-2.5 opacity-0 hover:opacity-100" /></div>
                                                        Completed
                                                    </button>
                                                )}
                                                <button onClick={() => setViewDetailItem(item)} className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all font-medium text-xs flex items-center gap-1.5" title="View Details">
                                                    <Eye className="w-4 h-4" /> Details
                                                </button>
                                                <button onClick={() => setConfirmAction({ type: 'delete', id: item.id })} className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-all flex items-center gap-1.5 text-xs" title="Delete"><Trash2 className="w-4 h-4" /> Hapus</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal Tambah Jadwal */}
            {mounted && modalOpen && createPortal(
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setModalOpen(false)}>
                    <div className="modal-content max-w-md w-full mx-auto relative animate-scale-in flex flex-col max-h-[90vh]">
                        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                            <div>
                                <h2 className="text-lg font-semibold text-surface-100 mt-1">Create Maintenance Schedule</h2>
                                <p className="text-xs text-surface-400">Select department and set maintenance schedule.</p>
                            </div>
                            <button onClick={() => setModalOpen(false)} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
                            <div>
                                <label className="label-text">Department</label>
                                <select required value={formData.department} onChange={e => setFormData({ ...formData, department: e.target.value })} className="select-field">
                                    <option value="" disabled>Select department...</option>
                                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="label-text">Task Name</label>
                                <input required type="text" value={formData.task_name} onChange={e => setFormData({ ...formData, task_name: e.target.value })} className="input-field" placeholder="Routine Maintenance / Cleaning / Physical Check" />
                            </div>
                            <div>
                                <label className="label-text">Reason</label>
                                <input type="text" value={formData.reason} onChange={e => setFormData({ ...formData, reason: e.target.value })} className="input-field" placeholder="Example: Monthly routine schedule, AC damage, etc" />
                            </div>
                            <div>
                                <label className="label-text">Scheduled Date</label>
                                <input required type="date" value={formData.scheduled_date} onChange={e => setFormData({ ...formData, scheduled_date: e.target.value })} className="input-field" />
                            </div>
                            <div>
                                <label className="label-text">Notes (Optional)</label>
                                <textarea value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} className="textarea-field w-full h-24" placeholder="Additional details..." />
                            </div>
                            <div className="pt-4 flex items-center justify-end gap-3 border-t border-surface-700/40">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-5 py-2.5 text-xs font-semibold text-surface-300 hover:text-white transition-colors">Cancel</button>
                                <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto relative cursor-pointer">
                                    {submitting ? 'Saving...' : 'Save Schedule'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            <ConfirmModal
                open={!!confirmAction}
                type={confirmAction?.type === 'delete' ? 'danger' : 'success'}
                title={confirmAction?.type === 'delete' ? 'Delete Schedule?' : 'Mark Completed?'}
                message={confirmAction?.type === 'delete' ? 'This schedule will be permanently deleted and cannot be undone.' : 'This maintenance schedule will be marked as completed.'}
                confirmText={confirmAction?.type === 'delete' ? 'Yes, Delete' : 'Yes, Complete'}
                cancelText="Cancel"
                onConfirm={handleConfirmAction}
                onCancel={() => setConfirmAction(null)}
            />
            {mounted && viewDetailItem && createPortal(
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setViewDetailItem(null)}>
                    <div className="modal-content max-w-lg w-full mx-auto relative animate-scale-in p-6">
                        <div className="flex items-center justify-between mb-5 border-b border-surface-700/50 pb-4">
                            <div>
                                <h2 className="text-xl font-semibold text-surface-100">Maintenance Details</h2>
                                <p className="text-sm text-surface-400 mt-1">Asset: {viewDetailItem.asset_number || '-'}</p>
                            </div>
                            <button onClick={() => setViewDetailItem(null)} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors bg-surface-800 border border-surface-700"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="space-y-4 text-sm mt-2">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-surface-500 text-xs mb-1 font-medium">Task Name</p>
                                    <p className="text-surface-200 bg-surface-800/50 p-2.5 rounded-lg border border-surface-700/30">{viewDetailItem.task_name}</p>
                                </div>
                                <div>
                                    <p className="text-surface-500 text-xs mb-1 font-medium">Department</p>
                                    <p className="text-surface-200 bg-surface-800/50 p-2.5 rounded-lg border border-surface-700/30">{viewDetailItem.department || '-'}</p>
                                </div>
                            </div>

                            <div>
                                <p className="text-surface-500 text-xs mb-1 font-medium">Maintenance Issue / Reason</p>
                                <div className="text-surface-200 bg-surface-800/80 p-3.5 rounded-xl border border-surface-700/50 min-h-[80px] leading-relaxed relative overflow-hidden">
                                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/50 rounded-l-xl"></div>
                                    {viewDetailItem.reason || <span className="italic text-surface-500">No specific reason provided.</span>}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 pt-2">
                                <div>
                                    <p className="text-surface-500 text-xs mb-1 font-medium flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Start Date</p>
                                    <p className="text-surface-300 font-medium">{formatDate(viewDetailItem.scheduled_date)}</p>
                                </div>
                                {viewDetailItem.status === 'completed' && (
                                    <div>
                                        <p className="text-surface-500 text-xs mb-1 font-medium flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> Completed At</p>
                                        <p className="text-emerald-400 font-medium">{formatDateTime(viewDetailItem.updated_at)}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="mt-7 flex justify-end">
                            <button onClick={() => setViewDetailItem(null)} className="btn-secondary px-5">Close</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
