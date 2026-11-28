'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, AlertCircle } from 'lucide-react';
import { Category, CategoryField, HardwareItem } from '@/lib/types';

interface HardwareFormProps { category: Category; item?: HardwareItem | null; onClose: () => void; onSaved: () => void; }

const statusOptions = [
    { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' },
    { value: 'maintenance', label: 'Repaired' }, { value: 'disposed', label: 'Disposed' }, { value: 'lost', label: 'Lost' },
];
const conditionOptions = [
    { value: 'excellent', label: 'Excellent' }, { value: 'good', label: 'Good' },
    { value: 'fair', label: 'Fair' }, { value: 'poor', label: 'Poor' }, { value: 'broken', label: 'Broken' },
];

export default function HardwareForm({ category, item, onClose, onSaved }: HardwareFormProps) {
    const [assetNumber, setAssetNumber] = useState(item?.asset_number || '');
    const [status, setStatus] = useState(item?.status || 'active');
    const [condition, setCondition] = useState(item?.condition || 'good');
    const [formData, setFormData] = useState<Record<string, string | number>>({});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const [apiError, setApiError] = useState('');
    const [mounted, setMounted] = useState(false);
    const [departments, setDepartments] = useState<string[]>([]);

    // Lock body scroll when modal is open
    useEffect(() => {
        setMounted(true);
        document.body.style.overflow = 'hidden';
        fetch('/api/departments').then(r => r.json()).then(d => setDepartments(d)).catch(e => console.error(e));
        return () => { document.body.style.overflow = ''; };
    }, []);

    useEffect(() => {
        if (item) {
            const init: Record<string, string | number> = { ...item.data };
            category.fields.forEach(f => { if (init[f.key] === undefined || init[f.key] === null) init[f.key] = ''; });
            setFormData(init);
        }
        else { const init: Record<string, string | number> = {}; category.fields.forEach(f => { init[f.key] = ''; }); setFormData(init); }
    }, [item, category]);

    const handleFieldChange = (key: string, value: string | number) => {
        setFormData(prev => ({ ...prev, [key]: value }));
        if (errors[key]) setErrors(prev => { const n = { ...prev }; delete n[key]; return n; });
    };

    const validate = (): boolean => {
        const e: Record<string, string> = {};
        if (!assetNumber.trim()) e.asset_number = 'Asset number is required';
        category.fields.forEach(f => { if (f.required && !formData[f.key] && formData[f.key] !== 0) e[f.key] = `${f.label} is required`; });
        setErrors(e); return Object.keys(e).length === 0;
    };

    const handleSubmit = async (ev: React.FormEvent) => {
        ev.preventDefault(); if (!validate()) return;
        setSaving(true); setApiError('');
        try {
            const url = item ? `/api/hardware/${item.id}` : '/api/hardware';
            const res = await fetch(url, {
                method: item ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ category_id: category.id, asset_number: assetNumber.trim(), data: formData, status, condition })
            });
            if (!res.ok) { const err = await res.json(); setApiError(err.error || 'Failed to save'); return; }
            window.dispatchEvent(new Event('maintenance-updated'));
            onSaved();
        } catch { setApiError('Network error occurred'); } finally { setSaving(false); }
    };

    const renderField = (field: CategoryField) => {
        const value = formData[field.key] ?? '';
        const error = errors[field.key];
        const errClass = error ? 'border-red-500/40 ring-1 ring-red-500/20' : '';

        switch (field.type) {
            case 'select': return (
                <div key={field.key}>
                    <label className="label-text">{field.label} {field.required && <span className="text-primary-400">*</span>}</label>
                    <select value={String(value)} onChange={(e) => handleFieldChange(field.key, e.target.value)} className={`select-field ${errClass}`}>
                        <option value="">Select {field.label}</option>
                        {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                    {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
                </div>
            );
            case 'textarea': return (
                <div key={field.key} className="sm:col-span-2">
                    <label className="label-text">{field.label} {field.required && <span className="text-primary-400">*</span>}</label>
                    <textarea value={String(value)} onChange={(e) => handleFieldChange(field.key, e.target.value)}
                        placeholder={`Enter ${field.label.toLowerCase()}`} className={`textarea-field ${errClass}`} rows={3} />
                    {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
                </div>
            );
            case 'number': return (
                <div key={field.key}>
                    <label className="label-text">{field.label} {field.required && <span className="text-primary-400">*</span>}</label>
                    <input type="number" value={value} onChange={(e) => handleFieldChange(field.key, e.target.value ? Number(e.target.value) : '')}
                        placeholder={`Enter ${field.label.toLowerCase()}`} className={`input-field ${errClass}`} />
                    {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
                </div>
            );
            case 'date': return (
                <div key={field.key}>
                    <label className="label-text">{field.label} {field.required && <span className="text-primary-400">*</span>}</label>
                    <input type="date" value={String(value)} onChange={(e) => handleFieldChange(field.key, e.target.value)} className={`input-field ${errClass}`} />
                    {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
                </div>
            );
            default: 
                if (field.key === 'department') {
                    return (
                        <div key={field.key}>
                            <label className="label-text">{field.label} {field.required && <span className="text-primary-400">*</span>}</label>
                            <select value={String(value)} onChange={(e) => handleFieldChange(field.key, e.target.value)} className={`select-field ${errClass}`}>
                                <option value="">Select Department</option>
                                {departments.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                            {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
                        </div>
                    );
                }
                return (
                <div key={field.key}>
                    <label className="label-text">{field.label} {field.required && <span className="text-primary-400">*</span>}</label>
                    <input type="text" value={String(value)} onChange={(e) => handleFieldChange(field.key, e.target.value)}
                        placeholder={`Enter ${field.label.toLowerCase()}`} className={`input-field ${errClass}`} />
                    {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
                </div>
            );
        }
    };

    if (!mounted) return null;

    return createPortal(
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal-content max-w-2xl w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '65vh' }}>
                {/* Header */}
                <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                    <div>
                        <h2 className="text-lg font-semibold text-surface-100">{item ? 'Edit Hardware' : 'Add New Hardware'}</h2>
                        <p className="text-xs text-surface-500 mt-0.5">Category: {category.name}</p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors"><X className="w-5 h-5" /></button>
                </div>

                {/* Body */}
                <div className="modal-body px-6 py-5 space-y-5 flex-1 overflow-y-auto" style={{ minHeight: 0 }}>
                    {apiError && (
                        <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" /><p className="text-sm text-red-400">{apiError}</p>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="label-text">Asset Number <span className="text-primary-400">*</span></label>
                            <input type="text" value={assetNumber} onChange={(e) => { setAssetNumber(e.target.value); if (errors.asset_number) setErrors(p => { const n = { ...p }; delete n.asset_number; return n; }); }}
                                placeholder="AST-XXXX-XXXX" className={`input-field font-mono ${errors.asset_number ? 'border-red-500/40 ring-1 ring-red-500/20' : ''}`} />
                            {errors.asset_number && <p className="text-red-400 text-xs mt-1">{errors.asset_number}</p>}
                        </div>
                        <div>
                            <label className="label-text">Status</label>
                            <select value={status} onChange={(e) => setStatus(e.target.value as HardwareItem['status'])} className="select-field">
                                {statusOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="label-text">Condition</label>
                            <select value={condition} onChange={(e) => setCondition(e.target.value as HardwareItem['condition'])} className="select-field">
                                {conditionOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                        </div>
                    </div>

                    <div className="border-t border-surface-700/30" />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {category.fields.map(field => renderField(field))}
                    </div>
                </div>

                {/* Footer */}
                <div className="modal-footer flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-700/30 bg-surface-900/50">
                    <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
                    <button type="button" onClick={handleSubmit} disabled={saving} className="btn-primary"><Save className="w-4 h-4" />{saving ? 'Saving...' : 'Save'}</button>
                </div>
            </div>
        </div>,
        document.body
    );
}
