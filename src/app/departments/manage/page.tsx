'use client';

import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Save, X, ArrowLeft, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default function ManageDepartmentsPage() {
    const [departments, setDepartments] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingDepartment, setEditingDepartment] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
    const [formName, setFormName] = useState('');
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);

    // Lock body scroll when modal is open
    useEffect(() => {
        if (showForm) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [showForm]);

    useEffect(() => { fetchDepartments(); }, []);

    const fetchDepartments = async () => {
        try { 
            const r = await fetch('/api/departments'); 
            if (r.ok) setDepartments(await r.json()); 
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const openAddForm = () => {
        setEditingDepartment(null); 
        setFormName(''); 
        setFormError(''); 
        setShowForm(true);
    };

    const openEditForm = (dept: string) => {
        setEditingDepartment(dept); 
        setFormName(dept); 
        setFormError(''); 
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!formName.trim()) { setFormError('Department name is required'); return; }
        setSaving(true); setFormError('');
        try {
            let res;
            if (editingDepartment) {
                res = await fetch('/api/departments', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ oldName: editingDepartment, newName: formName.trim() })
                });
            } else {
                res = await fetch('/api/departments', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: formName.trim() })
                });
            }
            if (!res.ok) { const e = await res.json(); setFormError(e.error || 'Failed to save'); return; }
            setShowForm(false); 
            fetchDepartments(); 
        } catch { setFormError('Network error occurred'); } finally { setSaving(false); }
    };

    const handleDelete = async (name: string) => {
        try { 
            const r = await fetch('/api/departments?name=' + encodeURIComponent(name), { method: 'DELETE' }); 
            if (r.ok) { 
                fetchDepartments(); 
                setConfirmDelete(null); 
            } 
        } catch (e) { console.error(e); }
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <Link href="/" className="inline-flex items-center gap-1 text-surface-500 hover:text-primary-400 text-sm mb-3 transition-colors">
                    <ArrowLeft className="w-4 h-4" /> Dashboard
                </Link>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="page-title text-3xl">Manage Departments</h1>
                        <p className="text-surface-400 mt-1">Add, edit, or delete departments available in forms and filters</p>
                    </div>
                    <button onClick={openAddForm} className="btn-primary"><Plus className="w-4 h-4" /> Add Department</button>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="w-10 h-10 border-4 border-primary-800 border-t-primary-400 rounded-full animate-spin" />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger-children">
                    {departments.map((dept) => (
                        <div key={dept} className="glass-card-hover p-4 flex items-center justify-between">
                            <h3 className="font-semibold text-surface-100">{dept}</h3>
                            <div className="flex items-center gap-1">
                                <button onClick={() => openEditForm(dept)} className="p-2 rounded-lg text-surface-500 hover:text-primary-400 hover:bg-primary-600/10 transition-all"><Edit className="w-4 h-4" /></button>
                                {confirmDelete === dept ? (
                                    <div className="flex items-center gap-1">
                                        <button onClick={() => handleDelete(dept)} className="px-2 py-1 rounded-lg text-xs font-medium bg-red-500/12 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-all">Delete</button>
                                        <button onClick={() => setConfirmDelete(null)} className="px-2 py-1 rounded-lg text-xs font-medium text-surface-400 hover:text-surface-200 hover:bg-surface-700/40 transition-all">Cancel</button>
                                    </div>
                                ) : (
                                    <button onClick={() => setConfirmDelete(dept)} className="p-2 rounded-lg text-surface-500 hover:text-red-400 hover:bg-red-500/10 transition-all"><Trash2 className="w-4 h-4" /></button>
                                )}
                            </div>
                        </div>
                    ))}
                    {departments.length === 0 && (
                        <div className="col-span-full py-12 text-center text-surface-500 mt-10">
                            No departments found. Use &quot;Add Department&quot; to create one.
                        </div>
                    )}
                </div>
            )}

            {showForm && (
                <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowForm(false)}>
                    <div className="modal-content max-w-md w-full mx-auto relative flex flex-col overflow-hidden">
                        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                            <h2 className="text-lg font-semibold text-surface-100">{editingDepartment ? 'Edit Department' : 'Add New Department'}</h2>
                            <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors"><X className="w-5 h-5" /></button>
                        </div>

                        <div className="modal-body px-6 py-5 space-y-5">
                            {formError && (
                                <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" /><p className="text-sm text-red-400">{formError}</p>
                                </div>
                            )}

                            <div>
                                <label className="label-text">Department Name <span className="text-primary-400">*</span></label>
                                <input 
                                    type="text" 
                                    value={formName} 
                                    onChange={(e) => setFormName(e.target.value)} 
                                    placeholder="Example: HR, IT, Finance" 
                                    className="input-field" 
                                    autoFocus
                                />
                            </div>
                        </div>

                        <div className="modal-footer flex items-center justify-end gap-3 px-6 py-4 border-t border-surface-700/30 bg-surface-900/50">
                            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
                            <button onClick={handleSave} disabled={saving} className="btn-primary"><Save className="w-4 h-4" />{saving ? 'Saving...' : 'Save Department'}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
