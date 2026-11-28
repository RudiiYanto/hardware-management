'use client';

import { useState, useEffect, useCallback } from 'react';
import { Bell, BellOff, Check, CheckCheck, Trash2, Wrench, Clock, Package, ClipboardList, AlertTriangle, XCircle } from 'lucide-react';

const typeIcons: Record<string, React.ReactNode> = {
  maintenance_overdue: <Wrench className="w-4 h-4" />,
  maintenance_upcoming: <Clock className="w-4 h-4" />,
  request_pending: <ClipboardList className="w-4 h-4" />,
  hardware_condition: <AlertTriangle className="w-4 h-4" />,
  repair_overdue: <Wrench className="w-4 h-4" />,
};

const typeColors: Record<string, string> = {
  maintenance_overdue: 'bg-red-500/15 text-red-400 border-red-500/25',
  maintenance_upcoming: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
  request_pending: 'bg-violet-500/15 text-violet-400 border-violet-500/25',
  hardware_condition: 'bg-orange-500/15 text-orange-400 border-orange-500/25',
  repair_overdue: 'bg-red-500/15 text-red-400 border-red-500/25',
};

const priorityColors: Record<string, string> = {
  low: 'text-surface-500',
  normal: 'text-primary-400',
  high: 'text-amber-400',
  urgent: 'text-red-400',
};

interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: number | null;
  is_read: number;
  priority: string;
  created_at: string;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const fetchNotifications = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (filter === 'unread') params.set('unread', 'true');
      const res = await fetch(`/api/notifications?${params}`);
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [filter]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const notifyUpdate = () => window.dispatchEvent(new Event('notifications-updated'));

  const markAsRead = async (id: number) => {
    await fetch('/api/notifications', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    fetchNotifications();
    notifyUpdate();
  };

  const markAllRead = async () => {
    await fetch('/api/notifications', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ markAllRead: true }) });
    fetchNotifications();
    notifyUpdate();
  };

  const deleteRead = async () => {
    await fetch('/api/notifications', { method: 'DELETE' });
    fetchNotifications();
    notifyUpdate();
  };

  const deleteOne = async (id: number) => {
    await fetch(`/api/notifications?id=${id}`, { method: 'DELETE' });
    fetchNotifications();
    notifyUpdate();
  };

  const formatTime = (dt: string) => {
    const now = new Date();
    const cleanStr = dt.replace(' ', 'T');
    const asUTC = new Date(cleanStr + (cleanStr.includes('Z') || cleanStr.includes('+') ? '' : 'Z'));
    const asLocal = new Date(cleanStr);
    
    const diffUTC = now.getTime() - asUTC.getTime();
    const diffLocal = now.getTime() - asLocal.getTime();
    
    let diffMs: number;
    let d: Date;
    if (diffUTC >= 0 && diffLocal >= 0) {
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

  if (loading) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
        <p className="text-surface-500 text-xs">Loading notifications...</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title text-2xl sm:text-3xl">Notifications</h1>
          <p className="text-surface-400 text-sm mt-1">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="btn-secondary text-xs">
              <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
            </button>
          )}
          <button onClick={deleteRead} className="btn-secondary text-xs">
            <Trash2 className="w-3.5 h-3.5" /> Clear Read
          </button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 p-1 bg-surface-800/50 rounded-xl w-fit border border-surface-700/30">
        {(['all', 'unread'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all capitalize
              ${filter === f ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/30' : 'text-surface-400 hover:text-surface-200'}`}>
            {f === 'all' ? 'All' : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      {/* Notification List */}
      <div className="glass-card overflow-hidden">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-surface-800/50 flex items-center justify-center mb-3">
              <BellOff className="w-6 h-6 text-surface-500" />
            </div>
            <p className="text-surface-400 text-sm">{filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}</p>
            <p className="text-surface-500 text-xs mt-1">Notifications will appear as events occur</p>
          </div>
        ) : (
          <div className="divide-y divide-surface-700/20">
            {notifications.map(n => (
              <div key={n.id} className={`flex items-start gap-4 px-5 py-4 transition-colors ${n.is_read ? 'opacity-60 hover:opacity-80' : 'hover:bg-surface-800/30'}`}>
                {/* Icon */}
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${typeColors[n.type] || 'bg-surface-700/20 text-surface-400 border-surface-700/30'}`}>
                  {typeIcons[n.type] || <Bell className="w-4 h-4" />}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-surface-100">{n.title}</h4>
                    {!n.is_read && <div className="w-2 h-2 rounded-full bg-primary-400 shrink-0" />}
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${priorityColors[n.priority] || 'text-surface-500'}`}>
                      {n.priority}
                    </span>
                  </div>
                  <p className="text-xs text-surface-400 mt-0.5 leading-relaxed">{n.message}</p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  {!n.is_read && (
                    <button onClick={() => markAsRead(n.id)} className="p-1.5 rounded-lg hover:bg-surface-700/50 text-surface-500 hover:text-emerald-400 transition-colors" title="Mark read">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button onClick={() => deleteOne(n.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-surface-500 hover:text-red-400 transition-colors" title="Delete">
                    <XCircle className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Time */}
                <div className="text-right shrink-0 w-16">
                  <p className="text-[11px] text-surface-500">{formatTime(n.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
