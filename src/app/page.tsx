'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Package, FolderOpen, CheckCircle, Wrench, Trash2, ArrowRight, AlertTriangle, ArrowLeft } from 'lucide-react';
import DynamicIcon from '@/components/DynamicIcon';
import HardwareDetail from '@/components/HardwareDetail';
import HardwareForm from '@/components/HardwareForm';
import { DashboardStats, HardwareItem, Category } from '@/lib/types';

const statusLabels: Record<string, string> = { active: 'Active', inactive: 'Inactive', maintenance: 'Repaired', disposed: 'Disposed', lost: 'Lost' };
const conditionLabels: Record<string, string> = { excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' };
const statusBarColors: Record<string, string> = { active: '#34d399', inactive: '#9fb3c8', maintenance: '#fbbf24', disposed: '#f87171', lost: '#f472b6' };
const conditionDots: Record<string, string> = { excellent: '#34d399', good: '#60a5fa', fair: '#fbbf24', poor: '#fb923c', broken: '#f87171' };

function getStatusBadgeClass(s: string) { return `badge badge-${s}`; }

function getFirstValue(item: HardwareItem): string {
  const keys = Object.keys(item.data);
  return keys.length > 0 ? String(item.data[keys[0]]) : '-';
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedItem, setSelectedItem] = useState<HardwareItem | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    fetch('/api/dashboard?_t=' + Date.now()).then(r => r.json()).then(setStats).catch(console.error).finally(() => setLoading(false));
    fetch('/api/categories').then(r => r.json()).then(setCategories).catch(console.error);
  }, []);

  const detailCategory = selectedItem ? categories.find(c => c.id === selectedItem.category_id) : null;

  const refreshDashboard = () => {
    fetch('/api/dashboard?_t=' + Date.now()).then(r => r.json()).then(setStats).catch(console.error);
  };

  const handleEdit = (item: HardwareItem) => {
    setShowDetail(false);
    setSelectedItem(item);
    setShowForm(true);
  };

  const handleDelete = async (item: HardwareItem) => {
    try {
      const res = await fetch(`/api/hardware/${item.id}`, { method: 'DELETE' });
      if (res.ok) {
        setShowDetail(false);
        refreshDashboard();
      }
    } catch (e) { console.error(e); }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
        <p className="text-surface-500 text-xs">Loading dashboard...</p>
      </div>
    </div>
  );
  if (!stats) return <div className="text-center text-surface-500 py-20">Failed to load data</div>;

  const totalStatusCount = stats.statusDistribution.reduce((a, s) => a + s.count, 0);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title text-2xl sm:text-3xl">Dashboard</h1>
          <p className="text-surface-400 text-sm mt-1">Hardware inventory summary</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 self-start sm:self-auto">
          <a href="http://10.0.2.212:3002/login" className="btn-secondary whitespace-nowrap"><ArrowLeft className="w-4 h-4" /> Back to Location</a>
          <Link href="/hardware" className="btn-primary whitespace-nowrap"><Package className="w-4 h-4" /> View Hardware</Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 stagger-children">
        {[
          { icon: Package, grad: 'from-primary-600/20 to-primary-800/10', ic: 'text-primary-400', value: stats.totalHardware, label: 'Total Hardware' },
          { icon: FolderOpen, grad: 'from-sky-600/20 to-sky-800/10', ic: 'text-sky-400', value: stats.totalCategories, label: 'Categories' },
          { icon: CheckCircle, grad: 'from-sky-600/20 to-emerald-800/10', ic: 'text-emerald-400', value: stats.activeItems, label: 'Active' },
          { icon: Wrench, grad: 'from-amber-600/20 to-amber-800/10', ic: 'text-amber-400', value: stats.maintenanceItems, label: 'Repaired' },
          { icon: Trash2, grad: 'from-red-600/20 to-red-800/10', ic: 'text-red-400', value: stats.disposedItems, label: 'Disposed' },
        ].map(({ icon: Icon, grad, ic, value, label }) => (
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

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-5">
          <h3 className="section-title mb-4">Status Distribution</h3>
          {stats.statusDistribution.length === 0 ? <p className="text-surface-500 text-sm text-center py-6">No data yet</p> : (
            <div className="space-y-3">
              {stats.statusDistribution.map(({ status, count }) => {
                const pct = totalStatusCount > 0 ? (count / totalStatusCount) * 100 : 0;
                return (
                  <div key={status}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs text-surface-300">{statusLabels[status] || status}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-surface-100">{count}</span>
                        <span className="text-[10px] text-surface-500 w-8 text-right">{pct.toFixed(0)}%</span>
                      </div>
                    </div>
                    <div className="h-2 bg-surface-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700 ease-out" style={{ width: `${pct}%`, backgroundColor: statusBarColors[status] || '#627d98' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-card p-5">
          <h3 className="section-title mb-4">Condition Distribution</h3>
          {stats.conditionDistribution.length === 0 ? <p className="text-surface-500 text-sm text-center py-6">No data yet</p> : (
            <div className="space-y-2.5">
              {stats.conditionDistribution.map(({ condition, count }) => {
                const total = stats.conditionDistribution.reduce((a, c) => a + c.count, 0);
                const pct = total > 0 ? (count / total) * 100 : 0;
                return (
                  <div key={condition} className="flex items-center gap-3 py-1">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: conditionDots[condition] || '#627d98' }} />
                    <span className="text-xs text-surface-300 flex-1">{conditionLabels[condition] || condition}</span>
                    <span className="text-xs font-semibold text-surface-100">{count}</span>
                    <span className="text-[10px] text-surface-500 w-8 text-right">{pct.toFixed(0)}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Categories */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="section-title">Hardware Categories</h3>
          <Link href="/categories/manage" className="text-primary-400 text-xs hover:text-primary-300 flex items-center gap-1 transition-colors font-medium">Manage <ArrowRight className="w-3 h-3" /></Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2.5 stagger-children">
          {stats.categoryCounts.map((cat) => (
            <Link key={cat.slug} href={`/categories/${cat.slug}`}
              className="flex items-center gap-3 p-3 rounded-xl bg-surface-800/40 border border-surface-700/30 hover:border-primary-500/25 hover:bg-surface-800/60 transition-all duration-200 group">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-600/20 to-primary-800/10 group-hover:from-primary-600/30 flex items-center justify-center transition-colors shrink-0">
                <DynamicIcon name={cat.icon} className="w-4 h-4 text-primary-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-surface-100 truncate">{cat.name}</p>
                <p className="text-[11px] text-surface-500">{cat.count} items</p>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-surface-600 group-hover:text-primary-400 transition-colors shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      {/* Recent */}
      <div className="glass-card overflow-hidden">
        <div className="flex items-center justify-between p-5 pb-0">
          <h3 className="section-title">Recent Hardware</h3>
          <Link href="/hardware" className="text-primary-400 text-xs hover:text-primary-300 flex items-center gap-1 transition-colors font-medium">All <ArrowRight className="w-3 h-3" /></Link>
        </div>

        {stats.recentItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-surface-800/50 flex items-center justify-center mb-3"><AlertTriangle className="w-6 h-6 text-surface-500" /></div>
            <p className="text-surface-400 text-sm">No hardware yet</p>
            <Link href="/categories/manage" className="btn-primary mt-4 text-xs">Add Categories</Link>
          </div>
        ) : (
          <>
            <div className="hidden sm:block overflow-hidden mt-3">
              <table className="w-full" style={{ tableLayout: 'fixed' }}>
                <thead><tr className="border-b border-surface-700/40">
                  <th className="table-header whitespace-nowrap">Asset Number</th><th className="table-header whitespace-nowrap">Category</th>
                  <th className="table-header whitespace-nowrap">Name</th><th className="table-header whitespace-nowrap">Status</th>
                  <th className="table-header whitespace-nowrap">Department</th>
                  <th className="table-header whitespace-nowrap">PIC</th>
                  <th className="table-header whitespace-nowrap">Create Time</th>
                  <th className="table-header whitespace-nowrap">Update Time</th>
                </tr></thead>
                <tbody>
                  {stats.recentItems.map((item) => (
                    <tr key={item.id} onClick={() => { setSelectedItem(item); setShowDetail(true); }}
                      className="border-b border-surface-700/20 hover:bg-surface-800/40 transition-colors cursor-pointer group">
                      <td className="table-cell"><span className="inline-block px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-300 font-mono text-[11px] font-semibold border border-sky-500/20">{item.asset_number}</span></td>
                      <td className="table-cell"><div className="flex items-center gap-1.5"><DynamicIcon name={item.category_icon || 'box'} className="w-3.5 h-3.5 text-surface-500" /><span className="text-xs text-surface-400">{item.category_name}</span></div></td>
                      <td className="table-cell text-surface-200 text-xs font-medium">{getFirstValue(item)}</td>
                      <td className="table-cell"><span className={getStatusBadgeClass(item.status)}>{statusLabels[item.status]}</span></td>
                      <td className="table-cell text-surface-300 text-[11px] font-medium whitespace-nowrap">{item.data?.department || '-'}</td>
                      <td className="table-cell text-surface-300 text-[11px] font-medium whitespace-nowrap">{item.data?.user_pic || '-'}</td>
                      <td className="table-cell text-surface-500 text-[11px] whitespace-nowrap">{new Date(item.created_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</td>
                      <td className="table-cell text-surface-500 text-[11px] whitespace-nowrap">{item.updated_at !== item.created_at ? new Date(item.updated_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="sm:hidden p-3 pt-3 space-y-2">
              {stats.recentItems.slice(0, 5).map((item) => (
                <div key={item.id} onClick={() => { setSelectedItem(item); setShowDetail(true); }}
                  className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30 active:bg-surface-800/60 transition-colors cursor-pointer">
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-block px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-300 font-mono text-[11px] font-semibold border border-sky-500/20">{item.asset_number}</span>
                    <span className={getStatusBadgeClass(item.status)}>{statusLabels[item.status]}</span>
                  </div>
                  <p className="text-sm text-surface-100 font-medium">{getFirstValue(item)}</p>
                  <div className="flex items-center gap-1.5 mt-1"><DynamicIcon name={item.category_icon || 'box'} className="w-3 h-3 text-surface-500" /><span className="text-[11px] text-surface-500">{item.category_name}</span></div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {showDetail && selectedItem && detailCategory && (
        <HardwareDetail
          item={selectedItem}
          category={detailCategory}
          onClose={() => setShowDetail(false)}
          onEdit={() => handleEdit(selectedItem)}
          onDelete={() => handleDelete(selectedItem)}
        />
      )}

      {showForm && selectedItem && detailCategory && (
        <HardwareForm
          category={detailCategory}
          item={selectedItem}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); refreshDashboard(); }}
        />
      )}
    </div>
  );
}
