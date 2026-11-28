import { getDatabase, queryOne } from '@/lib/database';
import { notFound } from 'next/navigation';
import { Shield, CheckCircle, Wrench, XCircle, AlertCircle, Calendar } from 'lucide-react';
import DynamicIcon from '@/components/DynamicIcon';

export default async function AssetPublicPage({ params }: { params: Promise<{ id: string }> }) {
    const { id: assetNumber } = await params;

    const db = await getDatabase();
    const query = `
        SELECT h.*, c.name as category_name, c.slug as category_slug, c.icon as category_icon, c.fields as category_fields
        FROM hardware_items h
        JOIN categories c ON h.category_id = c.id
        WHERE h.asset_number = ?
    `;
    const itemRow = await queryOne(db, query, [assetNumber]);

    if (!itemRow) {
        notFound();
    }

    const data = JSON.parse(itemRow.data as string);
    const categoryFields = JSON.parse(itemRow.category_fields as string);
    const status = itemRow.status as string;
    const condition = itemRow.condition as string;

    const statusMap: Record<string, { label: string, color: string, icon: any }> = {
        active: { label: 'Active', color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20', icon: CheckCircle },
        inactive: { label: 'Inactive', color: 'text-gray-400 bg-gray-500/10 border-gray-500/20', icon: AlertCircle },
        maintenance: { label: 'Repaired', color: 'text-amber-500 bg-amber-500/10 border-amber-500/20', icon: Wrench },
        disposed: { label: 'Disposed', color: 'text-red-500 bg-red-500/10 border-red-500/20', icon: XCircle },
        lost: { label: 'Lost', color: 'text-red-500 bg-red-500/10 border-red-500/20', icon: XCircle },
    };
    
    const conditionMap: Record<string, { label: string, color: string }> = {
        excellent: { label: 'Excellent', color: 'text-emerald-400 bg-emerald-500/10' },
        good: { label: 'Good', color: 'text-blue-400 bg-blue-500/10' },
        fair: { label: 'Fair', color: 'text-amber-400 bg-amber-500/10' },
        poor: { label: 'Poor', color: 'text-orange-400 bg-orange-500/10' },
        broken: { label: 'Broken', color: 'text-red-400 bg-red-500/10' },
    };

    const s = statusMap[status] || statusMap.inactive;
    const c = conditionMap[condition] || conditionMap.good;
    const StatusIcon = s.icon;

    return (
        <div className="min-h-[100dvh] bg-surface-950 text-surface-200 p-4 sm:p-6 lg:p-10 font-sans flex justify-center">
            <div className="max-w-3xl w-full space-y-6">
                <div className="text-center space-y-2 mb-8 mt-4">
                    <h2 className="text-[10px] sm:text-xs font-bold text-primary-400 tracking-[0.15em] uppercase px-4 py-1.5 bg-primary-500/10 rounded-full inline-block border border-primary-500/20">PT Giken Precision Indonesia</h2>
                    <h1 className="text-3xl sm:text-4xl font-black text-white tracking-wider mt-4">{assetNumber}</h1>
                </div>

                <div className="glass-card p-5 sm:p-8 border-t-4 border-t-primary-500">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-surface-700/50 pb-6 mb-6">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-600/20 to-primary-800/10 flex items-center justify-center shrink-0 shadow-inner">
                                <DynamicIcon name={itemRow.category_icon as string} className="w-7 h-7 text-primary-400 drop-shadow-lg" />
                            </div>
                            <div>
                                <p className="text-xs text-surface-400 font-bold tracking-widest uppercase mb-0.5">Category</p>
                                <p className="text-xl font-black text-surface-100">{itemRow.category_name as string}</p>
                            </div>
                        </div>
                        <div className="flex flex-row text-center sm:text-right gap-3">
                            <div className="bg-surface-800/50 border border-surface-700/50 rounded-xl p-3 flex-1 sm:flex-none">
                                <p className="text-[10px] text-surface-400 font-bold uppercase tracking-wider mb-2">Status</p>
                                <div className={`px-3 py-1.5 rounded-lg border flex items-center justify-center gap-2 text-[13px] font-bold shadow-sm ${s.color}`}>
                                    <StatusIcon className="w-3.5 h-3.5" /> {s.label}
                                </div>
                            </div>
                            <div className="bg-surface-800/50 border border-surface-700/50 rounded-xl p-3 flex-1 sm:flex-none">
                                <p className="text-[10px] text-surface-400 font-bold uppercase tracking-wider mb-2">Condition</p>
                                <div className={`px-3 py-1.5 rounded-lg border flex items-center justify-center gap-2 text-[13px] font-bold shadow-sm ${c.color} border-transparent`}>
                                    {c.label}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                        {categoryFields.map((field: any) => {
                            const val = data[field.key];
                            if (!val && val !== 0) return null;
                            return (
                                <div key={field.key} className={`space-y-1.5 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}>
                                    <div className="text-[11px] font-bold text-surface-500 uppercase tracking-wider flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 rounded-full bg-primary-500/50" />
                                        {field.label}
                                    </div>
                                    <p className="text-[15px] font-medium text-surface-200 break-words pl-3.5 bg-surface-900/50 p-2.5 rounded-lg border border-surface-800">
                                        {field.type === 'number' && field.key === 'purchase_price' ? `Rp ${Number(val).toLocaleString('en-US')}` : String(val)}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="glass-card p-5 sm:p-6 flex flex-col sm:flex-row justify-between gap-5 text-sm font-medium text-surface-400 bg-gradient-to-tr from-surface-900/80 to-surface-800/50">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-surface-800 border border-surface-700 text-surface-300">
                            <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-surface-500 mb-0.5">Registered At</p>
                            <p className="text-surface-200">{new Date(itemRow.created_at as string).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-primary-900/30 border border-primary-500/20 text-primary-400 shadow-[0_0_15px_rgba(75,152,223,0.1)]">
                            <Shield className="w-5 h-5" />
                        </div>
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-surface-500 mb-0.5">System Validation</p>
                            <p className="text-primary-300 font-bold">Verified Asset Tracker</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
