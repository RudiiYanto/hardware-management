'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Edit, Trash2, Save, X, ArrowLeft, GripVertical, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import DynamicIcon, { availableIcons } from '@/components/DynamicIcon';
import { Category, CategoryField } from '@/lib/types';

const fieldTypes = [
    { value: 'text', label: 'Text' }, { value: 'number', label: 'Number' },
    { value: 'date', label: 'Date' }, { value: 'select', label: 'Select (Dropdown)' }, { value: 'textarea', label: 'Long Text' },
];

export default function ManageCategoriesPage() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
    const [formName, setFormName] = useState('');
    const [formIcon, setFormIcon] = useState('box');
    const [formDescription, setFormDescription] = useState('');
    const [formFields, setFormFields] = useState<CategoryField[]>([]);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Lock body scroll when modal is open
    useEffect(() => {
        if (showForm) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [showForm]);

    useEffect(() => { fetchCategories(); }, []);

    const fetchCategories = async () => {
        try { const r = await fetch('/api/categories'); if (r.ok) setCategories(await r.json()); } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const openAddForm = () => {
        setEditingCategory(null); setFormName(''); setFormIcon('box'); setFormDescription('');
        setFormFields([
            { key: 'brand', label: 'Brand', type: 'text', required: true },
            { key: 'model', label: 'Model', type: 'text', required: false },
            { key: 'serial_number', label: 'Serial Number', type: 'text', required: true },
            { key: 'location', label: 'Location', type: 'text', required: true },
            { key: 'department', label: 'Department', type: 'text', required: true },
            { key: 'user_pic', label: 'User / PIC', type: 'text', required: true },
            { key: 'purchase_date', label: 'Purchase Date', type: 'date', required: false },
            { key: 'warranty_expiry', label: 'Warranty Expiry', type: 'date', required: false },
            { key: 'notes', label: 'Notes', type: 'textarea', required: false },
        ]);
        setFormError(''); setShowForm(true);
    };

    const openEditForm = (cat: Category) => {
        setEditingCategory(cat); setFormName(cat.name); setFormIcon(cat.icon); setFormDescription(cat.description);
        setFormFields([...cat.fields]); setFormError(''); setShowForm(true);
    };

    const addField = () => { setFormFields([...formFields, { key: `field_${Date.now()}`, label: '', type: 'text', required: false }]); };

    const updateField = (index: number, updates: Partial<CategoryField>) => {
        setFormFields(fields => fields.map((f, i) => {
            if (i === index) { const u = { ...f, ...updates }; if (updates.label && !editingCategory) u.key = updates.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); return u; }
            return f;
        }));
    };

    const removeField = (i: number) => { setFormFields(f => f.filter((_, idx) => idx !== i)); };
    const moveField = (i: number, dir: 'up' | 'down') => {
        const n = dir === 'up' ? i - 1 : i + 1;
        if (n < 0 || n >= formFields.length) return;
        const f = [...formFields];[f[i], f[n]] = [f[n], f[i]]; setFormFields(f);
    };

    const handleSave = async () => {
        if (!formName.trim()) { setFormError('Category name is required'); return; }
        if (formFields.length === 0) { setFormError('Must have at least 1 field'); return; }
        if (formFields.some(f => !f.label.trim())) { setFormError('All fields must have a label'); return; }
        setSaving(true); setFormError('');
        try {
            const body = {
                name: formName.trim(), icon: formIcon, description: formDescription.trim(),
                fields: formFields.map(f => ({ ...f, key: f.key || f.label.toLowerCase().replace(/[^a-z0-9]+/g, '_') }))
            };
            const url = editingCategory ? `/api/categories/${editingCategory.id}` : '/api/categories';
            const res = await fetch(url, { method: editingCategory ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            if (!res.ok) { const e = await res.json(); setFormError(e.error || 'Failed to save'); return; }
            setShowForm(false); fetchCategories(); window.dispatchEvent(new Event('categories-updated'));
        } catch { setFormError('Network error occurred'); } finally { setSaving(false); }
    };

    const handleDelete = async (id: number) => {
        try { const r = await fetch(`/api/categories/${id}`, { method: 'DELETE' }); if (r.ok) { fetchCategories(); setConfirmDelete(null); window.dispatchEvent(new Event('categories-updated')); } } catch (e) { console.error(e); }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <Link href="/" className="inline-flex items-center gap-1 text-surface-500 hover:text-primary-400 text-sm mb-3 transition-colors">
                    <ArrowLeft className="w-4 h-4" /> Dashboard
                </Link>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="page-title text-3xl">Manage Categories</h1>
                        <p className="text-surface-400 mt-1">Add, edit, or delete hardware categories</p>
                    </div>
                    <button onClick={openAddForm} className="btn-primary"><Plus className="w-4 h-4" /> Add Category</button>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="w-10 h-10 border-4 border-primary-800 border-t-primary-400 rounded-full animate-spin" />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger-children">
                    {categories.map((cat) => (
                        <div key={cat.id} className="glass-card-hover p-5">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-600/20 to-primary-800/10 flex items-center justify-center">
                                        <DynamicIcon name={cat.icon} className="w-5 h-5 text-primary-400" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-surface-100">{cat.name}</h3>
                                        <p className="text-xs text-surface-500 mt-0.5">{cat.description || 'No description'}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => openEditForm(cat)} className="p-2 rounded-lg text-surface-500 hover:text-primary-400 hover:bg-primary-600/10 transition-all"><Edit className="w-4 h-4" /></button>
                                    {confirmDelete === cat.id ? (
                                        <div className="flex items-center gap-1">
                                            <button onClick={() => handleDelete(cat.id)} className="px-2 py-1 rounded-lg text-xs font-medium bg-red-500/12 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-all">Delete</button>
                                            <button onClick={() => setConfirmDelete(null)} className="px-2 py-1 rounded-lg text-xs font-medium text-surface-400 hover:text-surface-200 hover:bg-surface-700/40 transition-all">Cancel</button>
                                        </div>
                                    ) : (
                                        <button onClick={() => setConfirmDelete(cat.id)} className="p-2 rounded-lg text-surface-500 hover:text-red-400 hover:bg-red-500/10 transition-all"><Trash2 className="w-4 h-4" /></button>
                                    )}
                                </div>
                            </div>

                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {cat.fields.slice(0, 6).map((field) => (
                                    <span key={field.key} className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-700/30 text-xs text-surface-300 border border-surface-700/40">
                                        {field.label}{field.required && <span className="text-primary-400 ml-0.5">*</span>}
                                    </span>
                                ))}
                                {cat.fields.length > 6 && <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs text-surface-500">+{cat.fields.length - 6} more</span>}
                            </div>

                            <div className="mt-3 pt-3 border-t border-surface-700/30 flex items-center justify-between">
                                <span className="text-xs text-surface-500">{cat.fields.length} fields</span>
                                <Link href={`/categories/${cat.slug}`} className="text-xs text-primary-400 hover:text-primary-300 font-medium transition-colors">View hardware →</Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {mounted && showForm && createPortal(
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
                    <div className="modal-content max-w-2xl w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '75vh' }}>
                        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                            <h2 className="text-lg font-semibold text-surface-100">{editingCategory ? 'Edit Category' : 'Add New Category'}</h2>
                            <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors"><X className="w-5 h-5" /></button>
                        </div>

                        <div className="modal-body px-6 py-5 space-y-5 flex-1 overflow-y-auto" style={{ minHeight: 0 }}>
                            {formError && (
                                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" /><p className="text-sm text-red-400">{formError}</p>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="label-text">Category Name <span className="text-primary-400">*</span></label>
                                    <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Example: UPS / Power Supply" className="input-field" />
                                </div>
                                <div>
                                    <label className="label-text">Icon</label>
                                    <div className="flex items-center gap-2">
                                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600/20 to-primary-800/10 flex items-center justify-center shrink-0">
                                            <DynamicIcon name={formIcon} className="w-5 h-5 text-primary-400" />
                                        </div>
                                        <select value={formIcon} onChange={(e) => setFormIcon(e.target.value)} className="select-field">
                                            {availableIcons.map(icon => <option key={icon} value={icon}>{icon}</option>)}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="label-text">Description</label>
                                <input type="text" value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="Short category description" className="input-field" />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-3">
                                    <label className="label-text mb-0">Field / Data Column</label>
                                    <button onClick={addField} className="btn-secondary text-xs px-3 py-1.5 shrink-0"><Plus className="w-3.5 h-3.5" /> Add Field</button>
                                </div>

                                <div className="space-y-2">
                                    {formFields.map((field, index) => (
                                        <div key={index} className="flex items-start gap-2 p-3 rounded-xl bg-surface-800/40 border border-surface-700/30">
                                            <div className="flex flex-col gap-1 pt-2">
                                                <button onClick={() => moveField(index, 'up')} disabled={index === 0}
                                                    className="p-0.5 text-surface-500 hover:text-primary-400 disabled:opacity-30 transition-colors">
                                                    <GripVertical className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2">
                                                <div className="sm:col-span-2">
                                                    <input type="text" value={field.label} onChange={(e) => updateField(index, { label: e.target.value })} placeholder="Field label" className="input-field text-xs py-2" />
                                                </div>
                                                <div>
                                                    <select value={field.type} onChange={(e) => updateField(index, { type: e.target.value as CategoryField['type'] })} className="select-field text-xs py-2">
                                                        {fieldTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                                    </select>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                                        <input type="checkbox" checked={field.required} onChange={(e) => updateField(index, { required: e.target.checked })}
                                                            className="w-3.5 h-3.5 rounded border-surface-600 text-primary-500 focus:ring-primary-500/30 shrink-0 bg-surface-800" />
                                                        <span className="text-xs text-surface-400">Required</span>
                                                    </label>
                                                    <button onClick={() => removeField(index)} className="p-1 text-surface-500 hover:text-red-400 transition-colors ml-auto shrink-0"><X className="w-3.5 h-3.5" /></button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {formFields.length === 0 && <div className="text-center py-8 text-surface-500 text-sm">No fields yet. Click "Add Field" to add.</div>}
                            </div>
                        </div>

                        <div className="modal-footer flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-700/30 bg-surface-900/50">
                            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
                            <button onClick={handleSave} disabled={saving} className="btn-primary"><Save className="w-4 h-4" />{saving ? 'Saving...' : 'Save Category'}</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
