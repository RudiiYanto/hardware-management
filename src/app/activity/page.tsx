'use client';

import { useState, useEffect, useCallback } from 'react';
import { History, Search, Filter, ChevronDown, ChevronUp, Trash2, Plus, Edit3, Eye, Check, XCircle, Package, Wrench, RefreshCw, ArrowRight } from 'lucide-react';

const actionIcons: Record<string, React.ReactNode> = {
  create: <Plus className="w-3.5 h-3.5" />,
  update: <Edit3 className="w-3.5 h-3.5" />,
  delete: <Trash2 className="w-3.5 h-3.5" />,
  approve: <Check className="w-3.5 h-3.5" />,
  reject: <XCircle className="w-3.5 h-3.5" />,
  fulfill: <Package className="w-3.5 h-3.5" />,
  repair: <Wrench className="w-3.5 h-3.5" />,
  status_change: <RefreshCw className="w-3.5 h-3.5" />,
  view: <Eye className="w-3.5 h-3.5" />,
};

const actionColors: Record<string, string> = {
  create: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  update: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  delete: 'bg-red-500/15 text-red-400 border-red-500/25',
  approve: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  reject: 'bg-red-500/15 text-red-400 border-red-500/25',
  fulfill: 'bg-primary-500/15 text-primary-400 border-primary-500/25',
  repair: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  status_change: 'bg-sky-500/15 text-sky-400 border-sky-500/25',
  import: 'bg-violet-500/15 text-violet-400 border-violet-500/25',
};

const entityColors: Record<string, string> = {
  hardware: 'text-primary-400',
  request: 'text-violet-400',
  category: 'text-sky-400',
  department: 'text-amber-400',
  schedule: 'text-emerald-400',
};

interface ActivityLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  entity_name: string;
  details: Record<string, unknown>;
  user_name: string;
  created_at: string;
}

export default function ActivityLogPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(0);
  const limit = 30;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(page * limit) });
      if (actionFilter !== 'all') params.set('action', actionFilter);
      if (entityFilter !== 'all') params.set('entity_type', entityFilter);
      if (search) params.set('search', search);

      const res = await fetch(`/api/activity?${params}`);
      const data = await res.json();
      setLogs(data.logs || []);
      setTotal(data.total || 0);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [page, actionFilter, entityFilter, search]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const formatTime = (dt: string) => {
    const now = new Date();
    // Try parsing as UTC first, then as local time
    const cleanStr = dt.replace(' ', 'T');
    const asUTC = new Date(cleanStr + (cleanStr.includes('Z') || cleanStr.includes('+') ? '' : 'Z'));
    const asLocal = new Date(cleanStr);
    
    // Use whichever gives a reasonable (positive, not too large) diff
    const diffUTC = now.getTime() - asUTC.getTime();
    const diffLocal = now.getTime() - asLocal.getTime();
    
    // Pick the one closest to now but still positive (in the past)
    let diffMs: number;
    let d: Date;
    if (diffUTC >= 0 && diffLocal >= 0) {
      // Both positive — use the smaller one (more recent)
      diffMs = Math.min(diffUTC, diffLocal);
      d = diffUTC <= diffLocal ? asUTC : asLocal;
    } else if (diffUTC >= 0) {
      diffMs = diffUTC; d = asUTC;
    } else if (diffLocal >= 0) {
      diffMs = diffLocal; d = asLocal;
    } else {
      return 'Just now';
    }

    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const totalPages = Math.ceil(total / limit);

  if (loading && logs.length === 0) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
        <p className="text-surface-500 text-xs">Loading activity log...</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title text-2xl sm:text-3xl">Activity Log</h1>
          <p className="text-surface-400 text-sm mt-1">Track all system changes and actions</p>
        </div>
        <div className="text-xs text-surface-500">{total} total entries</div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
            <input type="text" placeholder="Search by name, details..." className="input-field"
              style={{ paddingLeft: '2.5rem' }}
              value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
          </div>
          <button onClick={() => setShowFilters(!showFilters)} className="btn-secondary">
            <Filter className="w-4 h-4" /> Filter {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 pt-3 border-t border-surface-700/30">
            <div>
              <label className="label-text">Action</label>
              <select className="select-field" value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(0); }}>
                <option value="all">All Actions</option>
                <option value="create">Create</option>
                <option value="update">Update</option>
                <option value="delete">Delete</option>
                <option value="approve">Approve</option>
                <option value="reject">Reject</option>
                <option value="status_change">Status Change</option>
                <option value="import">Import</option>
              </select>
            </div>
            <div>
              <label className="label-text">Entity Type</label>
              <select className="select-field" value={entityFilter} onChange={e => { setEntityFilter(e.target.value); setPage(0); }}>
                <option value="all">All Types</option>
                <option value="hardware">Hardware</option>
                <option value="request">Request</option>
                <option value="category">Category</option>
                <option value="department">Department</option>
                <option value="schedule">Schedule</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Log Timeline */}
      <div className="glass-card overflow-hidden">
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-surface-800/50 flex items-center justify-center mb-3">
              <History className="w-6 h-6 text-surface-500" />
            </div>
            <p className="text-surface-400 text-sm">No activity logs yet</p>
            <p className="text-surface-500 text-xs mt-1">Actions will be recorded as you use the system</p>
          </div>
        ) : (
          <div className="divide-y divide-surface-700/20">
            {logs.map(log => (
              <div key={log.id} className="flex items-start gap-4 px-5 py-4 hover:bg-surface-800/30 transition-colors">
                {/* Action Icon */}
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${actionColors[log.action] || 'bg-surface-700/20 text-surface-400 border-surface-700/30'}`}>
                  {actionIcons[log.action] || <ArrowRight className="w-3.5 h-3.5" />}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-surface-100 capitalize">{log.action.replace('_', ' ')}</span>
                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${entityColors[log.entity_type] || 'text-surface-500'}`}>
                      {log.entity_type}
                    </span>
                  </div>
                  <p className="text-sm text-surface-300 mt-0.5">
                    {log.entity_name || `${log.entity_type} #${log.entity_id}`}
                  </p>
                  {log.details && Object.keys(log.details).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {Object.entries(log.details).slice(0, 4).map(([k, v]) => (
                        <span key={k} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-800/60 text-[10px] text-surface-400 border border-surface-700/30">
                          <span className="text-surface-500">{k}:</span> {String(v).substring(0, 30)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Time & User */}
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-surface-500">{formatTime(log.created_at)}</p>
                  <p className="text-[10px] text-surface-600 mt-0.5">{log.user_name}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-surface-500">
            Showing {page * limit + 1}-{Math.min((page + 1) * limit, total)} of {total}
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
              className="btn-secondary text-xs disabled:opacity-30">Previous</button>
            <span className="text-xs text-surface-400">Page {page + 1} of {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}
              className="btn-secondary text-xs disabled:opacity-30">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
