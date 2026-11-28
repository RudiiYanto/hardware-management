'use client';

import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Building, Package, Clock, Wrench, ClipboardList, Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import DynamicIcon from '@/components/DynamicIcon';

interface ReportData {
  monthlyTrend: { month: string; count: number }[];
  departmentStats: { department: string; total: number; active: number; maintenance: number; disposed: number }[];
  categoryBreakdown: { name: string; icon: string; total: number; active: number; maintenance: number; disposed: number; inactive: number }[];
  agingReport: { age_group: string; count: number }[];
  conditionOverview: { condition: string; count: number }[];
  maintenanceStats: { total: number; pending: number; completed: number; overdue: number };
  requestStats: { total: number; pending: number; approved: number; rejected: number; fulfilled: number };
  topDepartments: { department: string; count: number }[];
  summary: { totalItems: number; totalCategories: number; totalDepartments: number };
}

const conditionColors: Record<string, string> = { excellent: '#34d399', good: '#60a5fa', fair: '#fbbf24', poor: '#fb923c', broken: '#f87171' };
const conditionLabels: Record<string, string> = { excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' };
const agingColors = ['#34d399', '#60a5fa', '#fbbf24', '#fb923c', '#f87171'];

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetch('/api/reports').then(r => r.json()).then(setData).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleExport = async (format: 'excel' | 'csv') => {
    setExporting(true);
    try {
      const res = await fetch(`/api/export?format=${format}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hardware_export_${new Date().toISOString().split('T')[0]}.${format === 'excel' ? 'xlsx' : 'csv'}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { console.error(e); }
    setExporting(false);
  };

  const handlePrint = () => { window.print(); };

  if (loading) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-[3px] border-primary-800 border-t-primary-400 rounded-full animate-spin" />
        <p className="text-surface-500 text-xs">Loading reports...</p>
      </div>
    </div>
  );

  if (!data) return <div className="text-center text-surface-500 py-20">Failed to load reports</div>;

  const maxMonthly = Math.max(...data.monthlyTrend.map(m => m.count), 1);
  const maxDeptCount = Math.max(...data.topDepartments.map(d => d.count), 1);
  const totalAging = data.agingReport.reduce((s, a) => s + a.count, 0) || 1;
  const totalCondition = data.conditionOverview.reduce((s, c) => s + c.count, 0) || 1;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title text-2xl sm:text-3xl">Reports & Analytics</h1>
          <p className="text-surface-400 text-sm mt-1">Comprehensive hardware inventory analysis</p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button onClick={() => handleExport('excel')} disabled={exporting} className="btn-primary text-xs">
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel
          </button>
          <button onClick={() => handleExport('csv')} disabled={exporting} className="btn-secondary text-xs">
            <FileText className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button onClick={handlePrint} className="btn-secondary text-xs">
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 stagger-children">
        {[
          { icon: Package, label: 'Total Hardware', value: data.summary.totalItems, grad: 'from-primary-600/20 to-primary-800/10', ic: 'text-primary-400' },
          { icon: Building, label: 'Departments', value: data.summary.totalDepartments, grad: 'from-amber-600/20 to-amber-800/10', ic: 'text-amber-400' },
          { icon: Wrench, label: 'Maintenance Tasks', value: data.maintenanceStats.total, grad: 'from-sky-600/20 to-sky-800/10', ic: 'text-sky-400' },
          { icon: ClipboardList, label: 'Equipment Requests', value: data.requestStats.total, grad: 'from-violet-600/20 to-violet-800/10', ic: 'text-violet-400' },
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

      {/* Monthly Trend */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-primary-400" />
          <h3 className="section-title">Monthly Hardware Additions</h3>
        </div>
        {data.monthlyTrend.length === 0 ? (
          <p className="text-surface-500 text-sm text-center py-8">No data available</p>
        ) : (
          <div className="flex items-end gap-1.5 h-40" style={{ minHeight: '160px' }}>
            {data.monthlyTrend.map((m, i) => {
              const pct = (m.count / maxMonthly) * 100;
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1 group">
                  <span className="text-[10px] text-surface-400 font-semibold opacity-0 group-hover:opacity-100 transition-opacity">{m.count}</span>
                  <div className="w-full rounded-t-lg bg-gradient-to-t from-primary-600/80 to-primary-400/60 transition-all duration-500 hover:from-primary-500 hover:to-primary-400 cursor-pointer relative"
                    style={{ height: `${Math.max(pct, 4)}%`, animationDelay: `${i * 50}ms` }}>
                  </div>
                  <span className="text-[9px] text-surface-600 whitespace-nowrap">{m.month.slice(5)}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Department Distribution */}
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Building className="w-4 h-4 text-amber-400" />
            <h3 className="section-title">Hardware by Department</h3>
          </div>
          {data.topDepartments.length === 0 ? (
            <p className="text-surface-500 text-sm text-center py-6">No department data</p>
          ) : (
            <div className="space-y-2.5">
              {data.topDepartments.map(d => {
                const pct = (d.count / maxDeptCount) * 100;
                return (
                  <div key={d.department}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-surface-300">{d.department}</span>
                      <span className="text-xs font-semibold text-surface-100">{d.count}</span>
                    </div>
                    <div className="h-2 bg-surface-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-400 transition-all duration-700" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Hardware Aging */}
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-sky-400" />
            <h3 className="section-title">Hardware Age Distribution</h3>
          </div>
          {data.agingReport.length === 0 ? (
            <p className="text-surface-500 text-sm text-center py-6">No data</p>
          ) : (
            <div className="space-y-3">
              {data.agingReport.map((a, i) => {
                const pct = (a.count / totalAging) * 100;
                return (
                  <div key={a.age_group}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-surface-300">{a.age_group}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-surface-100">{a.count}</span>
                        <span className="text-[10px] text-surface-500 w-8 text-right">{pct.toFixed(0)}%</span>
                      </div>
                    </div>
                    <div className="h-2 bg-surface-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: agingColors[i] || '#627d98' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Category Breakdown Table */}
      <div className="glass-card overflow-hidden">
        <div className="p-5 pb-3 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-primary-400" />
          <h3 className="section-title">Category Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full" style={{ tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: '25%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '23%' }} />
            </colgroup>
            <thead>
              <tr className="border-b border-surface-700/40">
                <th className="table-header" style={{ textAlign: 'left' }}>Category</th>
                <th className="table-header" style={{ textAlign: 'center' }}>Total</th>
                <th className="table-header" style={{ textAlign: 'center' }}>Active</th>
                <th className="table-header" style={{ textAlign: 'center' }}>Maintenance</th>
                <th className="table-header" style={{ textAlign: 'center' }}>Disposed</th>
                <th className="table-header" style={{ textAlign: 'center' }}>Inactive</th>
                <th className="table-header" style={{ textAlign: 'left' }}>Distribution</th>
              </tr>
            </thead>
            <tbody>
              {data.categoryBreakdown.map(cat => {
                const total = cat.total || 1;
                return (
                  <tr key={cat.name} className="border-b border-surface-700/20 hover:bg-surface-800/40 transition-colors">
                    <td className="table-cell" style={{ textAlign: 'left' }}>
                      <div className="flex items-center gap-2">
                        <DynamicIcon name={cat.icon} className="w-4 h-4 text-primary-400" />
                        <span className="text-sm text-surface-200 font-medium">{cat.name}</span>
                      </div>
                    </td>
                    <td className="table-cell text-sm font-bold text-surface-100" style={{ textAlign: 'center' }}>{cat.total}</td>
                    <td className="table-cell text-xs text-emerald-400" style={{ textAlign: 'center' }}>{cat.active}</td>
                    <td className="table-cell text-xs text-amber-400" style={{ textAlign: 'center' }}>{cat.maintenance}</td>
                    <td className="table-cell text-xs text-red-400" style={{ textAlign: 'center' }}>{cat.disposed}</td>
                    <td className="table-cell text-xs text-surface-400" style={{ textAlign: 'center' }}>{cat.inactive}</td>
                    <td className="table-cell">
                      <div className="flex h-2.5 bg-surface-800 rounded-full overflow-hidden">
                        {cat.active > 0 && <div className="bg-emerald-500 transition-all" style={{ width: `${(cat.active / total) * 100}%` }} />}
                        {cat.maintenance > 0 && <div className="bg-amber-500 transition-all" style={{ width: `${(cat.maintenance / total) * 100}%` }} />}
                        {cat.disposed > 0 && <div className="bg-red-500 transition-all" style={{ width: `${(cat.disposed / total) * 100}%` }} />}
                        {cat.inactive > 0 && <div className="bg-surface-600 transition-all" style={{ width: `${(cat.inactive / total) * 100}%` }} />}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Condition Overview */}
        <div className="glass-card p-5">
          <h3 className="section-title mb-4">Condition Overview</h3>
          <div className="space-y-2.5">
            {data.conditionOverview.map(c => {
              const pct = (c.count / totalCondition) * 100;
              return (
                <div key={c.condition} className="flex items-center gap-3 py-1">
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: conditionColors[c.condition] || '#627d98' }} />
                  <span className="text-xs text-surface-300 flex-1">{conditionLabels[c.condition] || c.condition}</span>
                  <span className="text-xs font-semibold text-surface-100">{c.count}</span>
                  <span className="text-[10px] text-surface-500 w-8 text-right">{pct.toFixed(0)}%</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Maintenance Summary */}
        <div className="glass-card p-5">
          <h3 className="section-title mb-4">Maintenance Summary</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Total', value: data.maintenanceStats.total, color: 'text-surface-100' },
              { label: 'Pending', value: data.maintenanceStats.pending, color: 'text-amber-400' },
              { label: 'Completed', value: data.maintenanceStats.completed, color: 'text-emerald-400' },
              { label: 'Overdue', value: data.maintenanceStats.overdue, color: 'text-red-400' },
            ].map(s => (
              <div key={s.label} className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30 text-center">
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[10px] text-surface-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Request Summary */}
        <div className="glass-card p-5">
          <h3 className="section-title mb-4">Request Summary</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Pending', value: data.requestStats.pending, color: 'text-amber-400' },
              { label: 'Approved', value: data.requestStats.approved, color: 'text-emerald-400' },
              { label: 'Rejected', value: data.requestStats.rejected, color: 'text-red-400' },
              { label: 'Fulfilled', value: data.requestStats.fulfilled, color: 'text-primary-400' },
            ].map(s => (
              <div key={s.label} className="p-3 rounded-xl bg-surface-800/40 border border-surface-700/30 text-center">
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[10px] text-surface-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Department Detail Table */}
      {data.departmentStats.length > 0 && (
        <div className="glass-card overflow-hidden">
          <div className="p-5 pb-3 flex items-center gap-2">
            <Building className="w-4 h-4 text-amber-400" />
            <h3 className="section-title">Department Detail</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full" style={{ tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: '30%' }} />
                <col style={{ width: '17.5%' }} />
                <col style={{ width: '17.5%' }} />
                <col style={{ width: '17.5%' }} />
                <col style={{ width: '17.5%' }} />
              </colgroup>
              <thead>
                <tr className="border-b border-surface-700/40">
                  <th className="table-header" style={{ textAlign: 'left' }}>Department</th>
                  <th className="table-header" style={{ textAlign: 'center' }}>Total</th>
                  <th className="table-header" style={{ textAlign: 'center' }}>Active</th>
                  <th className="table-header" style={{ textAlign: 'center' }}>Maintenance</th>
                  <th className="table-header" style={{ textAlign: 'center' }}>Disposed</th>
                </tr>
              </thead>
              <tbody>
                {data.departmentStats.map(d => (
                  <tr key={d.department} className="border-b border-surface-700/20 hover:bg-surface-800/40 transition-colors">
                    <td className="table-cell text-sm text-surface-200 font-medium" style={{ textAlign: 'left' }}>{d.department}</td>
                    <td className="table-cell text-sm font-bold text-surface-100" style={{ textAlign: 'center' }}>{d.total}</td>
                    <td className="table-cell text-xs text-emerald-400" style={{ textAlign: 'center' }}>{d.active}</td>
                    <td className="table-cell text-xs text-amber-400" style={{ textAlign: 'center' }}>{d.maintenance}</td>
                    <td className="table-cell text-xs text-red-400" style={{ textAlign: 'center' }}>{d.disposed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
