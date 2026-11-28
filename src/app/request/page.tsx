'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ClipboardList, Plus, X, Search, Filter, ChevronDown, ChevronUp, Check, XCircle, Trash2, Edit3, Eye, Package, Clock, AlertTriangle, CheckCircle2, Ban } from 'lucide-react';
import DynamicIcon from '@/components/DynamicIcon';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Category, EquipmentRequest } from '@/lib/types';

const priorityLabels: Record<string, string> = { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' };
const priorityColors: Record<string, string> = {
  low: 'bg-surface-600/20 text-surface-400 border-surface-600/30',
  normal: 'bg-primary-500/15 text-primary-400 border-primary-500/25',
  high: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  urgent: 'bg-red-500/15 text-red-400 border-red-500/25',
};
const statusLabels: Record<string, string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', fulfilled: 'Fulfilled' };
const statusColors: Record<string, string> = {
  pending: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  approved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  rejected: 'bg-red-500/15 text-red-400 border-red-500/25',
  fulfilled: 'bg-primary-500/15 text-primary-400 border-primary-500/25',
};
const statusIcons: Record<string, React.ReactNode> = {
  pending: <Clock className="w-3.5 h-3.5" />,
  approved: <CheckCircle2 className="w-3.5 h-3.5" />,
  rejected: <Ban className="w-3.5 h-3.5" />,
  fulfilled: <Package className="w-3.5 h-3.5" />,
};

export default function RequestEquipmentPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [requests, setRequests] = useState<EquipmentRequest[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingRequest, setEditingRequest] = useState<EquipmentRequest | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | ''>('');
  const [formData, setFormData] = useState<Record<string, string | number>>({});
  const [requesterName, setRequesterName] = useState('');
  const [department, setDepartment] = useState('');
  const [priority, setPriority] = useState<string>('normal');
  const [reason, setReason] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Filter & detail state
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDetail, setShowDetail] = useState<EquipmentRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  useEffect(() => { setMounted(true); }, []);

  const fetchRequests = useCallback(() => {
    fetch('/api/requests').then(r => r.json()).then(setRequests).catch(console.error);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch('/api/categories').then(r => r.json()),
      fetch('/api/requests').then(r => r.json()),
      fetch('/api/departments').then(r => r.json()),
    ]).then(([cats, reqs, depts]) => {
      setCategories(cats);
      setRequests(reqs);
      setDepartments(Array.isArray(depts) ? depts.filter((d: string) => d && typeof d === 'string') : []);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const selectedCategory = categories.find(c => c.id === selectedCategoryId);

  const resetForm = () => {
    setSelectedCategoryId('');
    setFormData({});
    setRequesterName('');
    setDepartment('');
    setPriority('normal');
    setReason('');
    setQuantity(1);
    setEditingRequest(null);
  };

  const openNewForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (req: EquipmentRequest) => {
    setEditingRequest(req);
    setSelectedCategoryId(req.category_id);
    setFormData(req.data);
    setRequesterName(req.requester_name);
    setDepartment(req.department);
    setPriority(req.priority);
    setReason(req.reason);
    setQuantity(req.quantity);
    setShowDetail(null);
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!selectedCategoryId || !requesterName.trim()) return;
    setSubmitting(true);
    try {
      const payload = { category_id: selectedCategoryId, requester_name: requesterName.trim(), department, priority, reason, data: formData, quantity };

      if (editingRequest) {
        await fetch(`/api/requests/${editingRequest.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      } else {
        await fetch('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      }

      setShowForm(false);
      resetForm();
      fetchRequests();
    } catch (e) { console.error(e); }
    setSubmitting(false);
  };

  const handleStatusUpdate = async (req: EquipmentRequest, newStatus: string) => {
    try {
      await fetch(`/api/requests/${req.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, admin_notes: adminNotes }),
      });
      setShowDetail(null);
      setAdminNotes('');
      fetchRequests();
    } catch (e) { console.error(e); }
  };

  const handleDelete = async (id: number) => {
    try {
      await fetch(`/api/requests/${id}`, { method: 'DELETE' });
      setShowDetail(null);
      setConfirmDelete(null);
      fetchRequests();
    } catch (e) { console.error(e); }
  };

  // Filtering
  const filtered = requests.filter(r => {
    if (filterStatus !== 'all' && r.status !== filterStatus) return false;
    if (filterPriority !== 'all' && r.priority !== filterPriority) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchesSearch = r.request_number.toLowerCase().includes(q) ||
        r.requester_name.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        (r.category_name || '').toLowerCase().includes(q) ||
        Object.values(r.data).some(v => String(v).toLowerCase().includes(q));
      if (!matchesSearch) return false;
    }
    return true;
  });

  const stats = {
    total: requests.length,
    pending: requests.filter(r => r.status === 'pending').length,
    approved: requests.filter(r => r.status === 'approved').length,
    rejected: requests.filter(r => r.status === 'rejected').length,
    fulfilled: requests.filter(r => r.status === 'fulfilled').length,
  };

  if (loading) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
        <p className="text-surface-500 text-xs">Loading requests...</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title text-2xl sm:text-3xl">Request Equipment</h1>
          <p className="text-surface-400 text-sm mt-1">Submit and manage equipment requests</p>
        </div>
        <button onClick={openNewForm} className="btn-primary">
          <Plus className="w-4 h-4" /> New Request
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 stagger-children">
        {[
          { icon: ClipboardList, label: 'Total', value: stats.total, grad: 'from-primary-600/20 to-primary-800/10', ic: 'text-primary-400' },
          { icon: Clock, label: 'Pending', value: stats.pending, grad: 'from-amber-600/20 to-amber-800/10', ic: 'text-amber-400' },
          { icon: CheckCircle2, label: 'Approved', value: stats.approved, grad: 'from-emerald-600/20 to-emerald-800/10', ic: 'text-emerald-400' },
          { icon: Ban, label: 'Rejected', value: stats.rejected, grad: 'from-red-600/20 to-red-800/10', ic: 'text-red-400' },
          { icon: Package, label: 'Fulfilled', value: stats.fulfilled, grad: 'from-sky-600/20 to-sky-800/10', ic: 'text-sky-400' },
        ].map(({ icon: Icon, label, value, grad, ic }) => (
          <div key={label} className="stat-card">
            <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${grad} flex items-center justify-center`}>
              <Icon className={`w-[18px] h-[18px] ${ic}`} />
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold text-surface-100">{value}</p>
              <p className="text-[11px] text-surface-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="glass-card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
            <input type="text" placeholder="Search by request number, name, department..." className="input-field"
              style={{ paddingLeft: '2.5rem' }}
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
          </div>
          <button onClick={() => setShowFilters(!showFilters)} className="btn-secondary">
            <Filter className="w-4 h-4" /> Filter {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-surface-700/30">
            <div>
              <label className="label-text">Status</label>
              <select className="select-field" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="fulfilled">Fulfilled</option>
              </select>
            </div>
            <div>
              <label className="label-text">Priority</label>
              <select className="select-field" value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
                <option value="all">All Priority</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Request List */}
      <div className="glass-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-surface-800/50 flex items-center justify-center mb-3">
              <ClipboardList className="w-6 h-6 text-surface-500" />
            </div>
            <p className="text-surface-400 text-sm">{requests.length === 0 ? 'No requests yet' : 'No matching requests'}</p>
            {requests.length === 0 && (
              <button onClick={openNewForm} className="btn-primary mt-4 text-xs">
                <Plus className="w-3 h-3" /> Create First Request
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full" style={{ tableLayout: 'fixed' }}>
                <thead>
                  <tr className="border-b border-surface-700/40">
                    <th className="table-header" style={{ width: '150px' }}>Request No.</th>
                    <th className="table-header" style={{ width: '100px' }}>Category</th>
                    <th className="table-header" style={{ width: '120px' }}>Requester</th>
                    <th className="table-header" style={{ width: '110px' }}>Department</th>
                    <th className="table-header" style={{ width: '50px' }}>Qty</th>
                    <th className="table-header" style={{ width: '80px' }}>Priority</th>
                    <th className="table-header" style={{ width: '110px' }}>Status</th>
                    <th className="table-header" style={{ width: '110px' }}>Date</th>
                    <th className="table-header" style={{ width: '130px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(req => (
                    <tr key={req.id} className="border-b border-surface-700/20 hover:bg-surface-800/40 transition-colors">
                      <td className="table-cell">
                        <button onClick={() => { setShowDetail(req); setAdminNotes(req.admin_notes || ''); }}
                          className="inline-block px-2 py-1 rounded-md bg-violet-500/15 text-violet-300 font-mono text-[10px] font-semibold border border-violet-500/20 hover:bg-violet-500/25 transition-colors whitespace-nowrap">
                          {req.request_number}
                        </button>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-1.5">
                          <DynamicIcon name={req.category_icon || 'box'} className="w-3.5 h-3.5 text-surface-500 shrink-0" />
                          <span className="text-xs text-surface-400 truncate">{req.category_name}</span>
                        </div>
                      </td>
                      <td className="table-cell text-surface-200 text-xs font-medium truncate">{req.requester_name}</td>
                      <td className="table-cell text-surface-300 text-[11px] truncate">{req.department || '-'}</td>
                      <td className="table-cell text-surface-200 text-xs font-semibold text-center">{req.quantity}</td>
                      <td className="table-cell">
                        <span className={`badge ${priorityColors[req.priority]}`}>{priorityLabels[req.priority]}</span>
                      </td>
                      <td className="table-cell">
                        <span className={`badge ${statusColors[req.status]} inline-flex items-center gap-1 whitespace-nowrap`}>
                          {statusIcons[req.status]} {statusLabels[req.status]}
                        </span>
                      </td>
                      <td className="table-cell text-surface-500 text-[11px]">
                        {new Date(req.created_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-1">
                          <button onClick={() => { setShowDetail(req); setAdminNotes(req.admin_notes || ''); }}
                            className="p-1.5 rounded-lg hover:bg-surface-700/50 text-surface-400 hover:text-primary-400 transition-colors" title="View">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {req.status === 'pending' && (
                            <>
                              <button onClick={() => handleStatusUpdate(req, 'approved')}
                                className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-surface-400 hover:text-emerald-400 transition-colors" title="Approve">
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => handleStatusUpdate(req, 'rejected')}
                                className="p-1.5 rounded-lg hover:bg-red-500/10 text-surface-400 hover:text-red-400 transition-colors" title="Reject">
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {req.status === 'approved' && (
                            <button onClick={() => handleStatusUpdate(req, 'fulfilled')}
                              className="p-1.5 rounded-lg hover:bg-primary-500/15 text-surface-400 hover:text-primary-400 transition-colors" title="Mark Fulfilled">
                              <Package className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {req.status === 'pending' && (
                            <button onClick={() => openEditForm(req)}
                              className="p-1.5 rounded-lg hover:bg-surface-700/50 text-surface-400 hover:text-amber-400 transition-colors" title="Edit">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button onClick={() => setConfirmDelete(req.id)}
                            className="p-1.5 rounded-lg hover:bg-red-500/10 text-surface-400 hover:text-red-400 transition-colors" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="sm:hidden p-3 space-y-2">
              {filtered.map(req => (
                <div key={req.id} onClick={() => { setShowDetail(req); setAdminNotes(req.admin_notes || ''); }}
                  className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30 active:bg-surface-800/60 transition-colors cursor-pointer">
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-block px-2.5 py-1 rounded-md bg-violet-500/15 text-violet-300 font-mono text-[11px] font-semibold border border-violet-500/20">{req.request_number}</span>
                    <span className={`badge ${statusColors[req.status]} flex items-center gap-1`}>{statusIcons[req.status]} {statusLabels[req.status]}</span>
                  </div>
                  <p className="text-sm text-surface-100 font-medium">{req.requester_name}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <div className="flex items-center gap-1"><DynamicIcon name={req.category_icon || 'box'} className="w-3 h-3 text-surface-500" /><span className="text-[11px] text-surface-500">{req.category_name}</span></div>
                    <span className="text-surface-600">•</span>
                    <span className={`badge text-[10px] ${priorityColors[req.priority]}`}>{priorityLabels[req.priority]}</span>
                    <span className="text-surface-600">•</span>
                    <span className="text-[11px] text-surface-500">Qty: {req.quantity}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ===== NEW/EDIT REQUEST MODAL ===== */}
      {mounted && showForm && createPortal(
        <div className="modal-overlay" onClick={() => { setShowForm(false); resetForm(); }}>
          <div className="modal-content max-w-2xl w-full mx-auto" style={{ maxHeight: '65vh' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-surface-100">{editingRequest ? 'Edit Request' : 'New Equipment Request'}</h2>
                <button onClick={() => { setShowForm(false); resetForm(); }} className="p-1.5 rounded-lg hover:bg-surface-700/50 text-surface-400"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="modal-body space-y-4">
              {/* Category Selection */}
              <div>
                <label className="label-text">Equipment Category <span className="text-red-400">*</span></label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.map(cat => (
                    <button key={cat.id} onClick={() => { setSelectedCategoryId(cat.id); setFormData({}); }}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all text-left ${selectedCategoryId === cat.id
                        ? 'bg-primary-500/15 border-primary-500/40 text-primary-300'
                        : 'bg-surface-800/40 border-surface-700/30 text-surface-300 hover:border-surface-600/50'
                      }`}>
                      <DynamicIcon name={cat.icon} className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-medium truncate">{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Requester Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Requester Name <span className="text-red-400">*</span></label>
                  <input type="text" className="input-field" placeholder="Your full name"
                    value={requesterName} onChange={e => setRequesterName(e.target.value)} />
                </div>
                <div>
                  <label className="label-text">Department</label>
                  <select className="select-field" value={department} onChange={e => setDepartment(e.target.value)}>
                    <option value="">Select department</option>
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Priority</label>
                  <select className="select-field" value={priority} onChange={e => setPriority(e.target.value)}>
                    <option value="low">Low — Not urgent</option>
                    <option value="normal">Normal — Standard</option>
                    <option value="high">High — Important</option>
                    <option value="urgent">Urgent — Critical</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Quantity</label>
                  <input type="number" min={1} className="input-field" value={quantity} onChange={e => setQuantity(parseInt(e.target.value) || 1)} />
                </div>
              </div>

              <div>
                <label className="label-text">Reason / Justification</label>
                <textarea className="textarea-field" rows={2} placeholder="Why do you need this equipment?"
                  value={reason} onChange={e => setReason(e.target.value)} />
              </div>

              {/* Dynamic Category Fields */}
              {selectedCategory && selectedCategory.fields.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-surface-200 mb-3 flex items-center gap-2">
                    <DynamicIcon name={selectedCategory.icon} className="w-4 h-4 text-primary-400" />
                    {selectedCategory.name} — Specifications
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedCategory.fields.map(field => (
                      <div key={field.key} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
                        <label className="label-text">
                          {field.label} {field.required && <span className="text-red-400">*</span>}
                        </label>
                        {field.type === 'select' ? (
                          <select className="select-field"
                            value={formData[field.key] || ''} onChange={e => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}>
                            <option value="">Select...</option>
                            {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        ) : field.type === 'textarea' ? (
                          <textarea className="textarea-field" rows={2}
                            value={formData[field.key] || ''} onChange={e => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))} />
                        ) : (
                          <input type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                            className="input-field" placeholder={field.label}
                            value={formData[field.key] || ''} onChange={e => setFormData(prev => ({ ...prev, [field.key]: field.type === 'number' ? (parseFloat(e.target.value) || '') : e.target.value }))} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <div className="flex items-center justify-end gap-2">
                <button onClick={() => { setShowForm(false); resetForm(); }} className="btn-secondary">Cancel</button>
                <button onClick={handleSubmit} disabled={!selectedCategoryId || !requesterName.trim() || submitting}
                  className="btn-primary">
                  {submitting ? 'Saving...' : editingRequest ? 'Update Request' : 'Submit Request'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ===== DETAIL MODAL ===== */}
      {mounted && showDetail && createPortal(
        <div className="modal-overlay" onClick={() => setShowDetail(null)}>
          <div className="modal-content max-w-2xl w-full mx-auto" style={{ maxHeight: '65vh' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header px-6 py-4 border-b border-surface-700/40">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="inline-block px-3 py-1.5 rounded-lg bg-violet-500/15 text-violet-300 font-mono text-sm font-bold border border-violet-500/20 whitespace-nowrap">
                    {showDetail.request_number}
                  </span>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold border whitespace-nowrap ${statusColors[showDetail.status]}`}>
                    {statusIcons[showDetail.status]} {statusLabels[showDetail.status]}
                  </span>
                </div>
                <button onClick={() => setShowDetail(null)} className="p-1.5 rounded-lg hover:bg-surface-700/50 text-surface-400 shrink-0 ml-4"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="modal-body px-6 py-5 space-y-4 overflow-y-auto" style={{ minHeight: 0 }}>
              {/* Request Info */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                  <p className="text-[10px] text-surface-500 uppercase tracking-wider mb-1">Requester</p>
                  <p className="text-sm text-surface-100 font-medium">{showDetail.requester_name}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                  <p className="text-[10px] text-surface-500 uppercase tracking-wider mb-1">Department</p>
                  <p className="text-sm text-surface-100 font-medium">{showDetail.department || '-'}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                  <p className="text-[10px] text-surface-500 uppercase tracking-wider mb-1">Category</p>
                  <div className="flex items-center gap-1.5">
                    <DynamicIcon name={showDetail.category_icon || 'box'} className="w-4 h-4 text-primary-400" />
                    <p className="text-sm text-surface-100 font-medium">{showDetail.category_name}</p>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                  <p className="text-[10px] text-surface-500 uppercase tracking-wider mb-1">Priority</p>
                  <span className={`badge ${priorityColors[showDetail.priority]} inline-flex items-center gap-1`}>{priorityLabels[showDetail.priority]}</span>
                </div>
                <div className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                  <p className="text-[10px] text-surface-500 uppercase tracking-wider mb-1">Quantity</p>
                  <p className="text-sm text-surface-100 font-bold">{showDetail.quantity}</p>
                </div>
                <div className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                  <p className="text-[10px] text-surface-500 uppercase tracking-wider mb-1">Request Date</p>
                  <p className="text-xs text-surface-100 font-medium">
                    {new Date(showDetail.created_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                  </p>
                </div>
              </div>

              {/* Reason */}
              {showDetail.reason && (
                <div className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                  <p className="text-[10px] text-surface-500 uppercase tracking-wider mb-1">Reason / Justification</p>
                  <p className="text-sm text-surface-200">{showDetail.reason}</p>
                </div>
              )}

              {/* Equipment Specs */}
              {Object.keys(showDetail.data).length > 0 && (() => {
                const cat = categories.find(c => c.id === showDetail.category_id);
                return (
                  <div>
                    <h3 className="text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Requested Specifications</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Object.entries(showDetail.data).filter(([, v]) => v && String(v).trim()).map(([key, value]) => {
                        const fieldDef = cat?.fields.find(f => f.key === key);
                        return (
                          <div key={key} className="flex items-start gap-2 p-2.5 rounded-lg bg-surface-900/50">
                            <span className="text-[11px] text-surface-500 min-w-[100px] shrink-0">{fieldDef?.label || key}</span>
                            <span className="text-[11px] text-surface-200 font-medium">{String(value)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Admin Notes */}
              <div>
                <label className="label-text">Admin Notes</label>
                <textarea className="textarea-field" rows={2} placeholder="Add notes (visible to requester)..."
                  value={adminNotes} onChange={e => setAdminNotes(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {showDetail.status === 'pending' && (
                    <button onClick={() => openEditForm(showDetail)} className="btn-secondary text-xs"><Edit3 className="w-3.5 h-3.5" /> Edit</button>
                  )}
                  <button onClick={() => setConfirmDelete(showDetail.id)} className="btn-danger text-xs"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                </div>
                <button onClick={() => setShowDetail(null)} className="btn-secondary text-xs">Close</button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      <ConfirmDialog
        open={confirmDelete !== null}
        title="Delete Request"
        message="Are you sure you want to delete this request? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => { if (confirmDelete !== null) handleDelete(confirmDelete); }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
