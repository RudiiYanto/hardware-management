'use client';

import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Upload, Download, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import { Category } from '@/lib/types';

interface ImportCSVModalProps {
    categories: Category[];
    initialCategory?: Category | null;
    onClose: () => void;
    onSuccess: () => void;
}

export default function ImportCSVModal({ categories, initialCategory, onClose, onSuccess }: ImportCSVModalProps) {
    const [selectedCategoryId, setSelectedCategoryId] = useState<number>(initialCategory ? initialCategory.id : (categories.length > 0 ? categories[0].id : 0));
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [mounted, setMounted] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Lock body scroll and set mounted
    useEffect(() => {
        setMounted(true);
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = ''; };
    }, []);

    const activeCategory = categories.find(c => c.id === selectedCategoryId);

    const handleDownloadTemplate = () => {
        if (!activeCategory) return;
        const headers = ['Asset Number', 'Status', 'Condition'];
        const allFields = activeCategory.fields;
        allFields.forEach(f => headers.push(f.label));

        const sampleRow = [`AST-${activeCategory.slug.substring(0, 3).toUpperCase()}-999`, 'Active', 'Good'];
        allFields.forEach(f => {
            if (f.type === 'number') {
                sampleRow.push(f.key === 'purchase_price' ? '5000000' : '1');
            } else if (f.type === 'date') {
                sampleRow.push('2026-03-07');
            } else if (f.type === 'select' && f.options && f.options.length > 0) {
                sampleRow.push(f.options[0]);
            } else if (f.key === 'mac_address') {
                sampleRow.push('00:1A:2B:3C:4D:5E');
            } else if (f.key === 'ip_address') {
                sampleRow.push('192.168.1.100');
            } else {
                sampleRow.push(`Sample ${f.label}`);
            }
        });

        const csv = [
            headers.join(','),
            sampleRow.map(v => `"${v}"`).join(',')
        ].join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const safeName = activeCategory.name.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        a.download = `Template-Import-${safeName}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setFile(e.target.files[0]);
            setError('');
            setSuccessMsg('');
        }
    };

    const parseCSV = (text: string) => {
        const rows: string[][] = [];
        let currentRow: string[] = [];
        let currentCell = '';
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            if (char === '"' && text[i + 1] === '"') {
                currentCell += '"';
                i++;
            } else if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                currentRow.push(currentCell.trim());
                currentCell = '';
            } else if (char === '\n' && !inQuotes) {
                currentRow.push(currentCell.trim());
                if (currentRow.some(c => c !== '')) rows.push(currentRow);
                currentRow = [];
                currentCell = '';
            } else {
                if (char !== '\r') currentCell += char;
            }
        }
        if (currentCell || currentRow.length > 0) {
            currentRow.push(currentCell.trim());
            if (currentRow.some(c => c !== '')) rows.push(currentRow);
        }
        return rows;
    };

    const handleImport = async () => {
        if (!file || !activeCategory) {
            setError('Please select a CSV file and category first.');
            return;
        }

        setLoading(true);
        setError('');
        setSuccessMsg('');

        try {
            const text = await file.text();
            const rows = parseCSV(text);

            if (rows.length < 2) {
                throw new Error('CSV file is empty or has no data rows.');
            }

            const headers = rows[0].map(h => h.toLowerCase());

            const statusMap: Record<string, string> = { 'active': 'active', 'inactive': 'inactive', 'maintenance': 'maintenance', 'disposed': 'disposed', 'lost': 'lost' };
            const conditionMap: Record<string, string> = { 'excellent': 'excellent', 'good': 'good', 'fair': 'fair', 'poor': 'poor', 'broken': 'broken' };

            const parsedItems = [];

            for (let i = 1; i < rows.length; i++) {
                const row = rows[i];
                if (row.length < 3) continue;

                const itemData: Record<string, any> = {};
                let assetObj = {
                    asset_number: '',
                    status: 'active',
                    condition: 'good',
                    data: itemData
                };

                row.forEach((colValue, idx) => {
                    if (idx >= headers.length) return;
                    const h = headers[idx];

                    if (h === 'asset number' || h === 'asset_number') {
                        assetObj.asset_number = colValue;
                    } else if (h === 'status') {
                        assetObj.status = statusMap[colValue.toLowerCase()] || 'active';
                    } else if (h === 'condition' || h === 'kondisi') {
                        assetObj.condition = conditionMap[colValue.toLowerCase()] || 'good';
                    } else {
                        const field = activeCategory.fields.find(f => 
                            f.label.toLowerCase() === h || 
                            f.label.toLowerCase().replace(/[^a-z0-9]/g, '') === h.replace(/[^a-z0-9]/g, '') ||
                            f.key.toLowerCase().replace(/[^a-z0-9]/g, '') === h.replace(/[^a-z0-9]/g, '')
                        );
                        if (field) {
                            const val = colValue === '-' ? '' : colValue; // Treat standalone hyphens as empty values gracefully
                            if (field.type === 'number') {
                                const numStr = String(val).replace(/[^0-9.-]/g, '');
                                const parsedNum = Number(numStr);
                                itemData[field.key] = (numStr && !isNaN(parsedNum)) ? parsedNum : null;
                            } else {
                                itemData[field.key] = val;
                            }
                        }
                    }
                });

                if (assetObj.asset_number) {
                    parsedItems.push(assetObj);
                }
            }

            if (parsedItems.length === 0) {
                throw new Error('No valid data found to import (Asset Number is required).');
            }

            const res = await fetch('/api/hardware/import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    category_id: selectedCategoryId,
                    items: parsedItems
                })
            });

            const result = await res.json();

            if (!res.ok) throw new Error(result.error || 'System error occurred');

            setSuccessMsg(`Successfully added ${result.inserted} items. ${result.updated > 0 ? `(Updated ${result.updated} existing Asset Numbers)` : ''}`);
            setTimeout(() => onSuccess(), 2500);

        } catch (err: any) {
            setError(err.message || 'Failed to process CSV file.');
        } finally {
            setLoading(false);
        }
    };

    if (!activeCategory || !mounted) return null;

    return createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 animate-fade-in">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-lg bg-surface-900 border border-surface-700/60 rounded-2xl shadow-2xl shadow-black/50 flex flex-col max-h-[90vh] overflow-hidden">
                <div className="flex items-center justify-between p-4 sm:p-5 border-b border-surface-700/50">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600/20 to-primary-800/10 flex items-center justify-center">
                            <Upload className="w-5 h-5 text-primary-400" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-surface-100">Import CSV</h2>
                            <p className="text-xs text-surface-400">Add multiple hardware at once</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors"><X className="w-5 h-5" /></button>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-5">

                    {error && (
                        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 flex gap-2.5 items-start">
                            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                            <p className="text-sm text-red-200">{error}</p>
                        </div>
                    )}

                    {successMsg && (
                        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex gap-2.5 items-start">
                            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <p className="text-sm text-emerald-200">{successMsg}</p>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label className="text-sm font-medium text-surface-200">Hardware Category</label>
                        {initialCategory ? (
                            <div className="w-full py-2 px-3.5 bg-surface-800/50 border border-surface-700/50 rounded-xl text-surface-100 text-[13px]">
                                {activeCategory.name}
                            </div>
                        ) : (
                            <select
                                value={selectedCategoryId}
                                onChange={(e) => setSelectedCategoryId(Number(e.target.value))}
                                className="select-field w-full"
                                disabled={loading}
                            >
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        )}
                    </div>

                    <div className="p-4 rounded-xl bg-surface-800/60 border border-surface-700/60 flex flex-col items-center justify-center text-center gap-3">
                        <FileText className="w-8 h-8 text-surface-500" />
                        <div>
                            <p className="text-sm font-medium text-surface-200">Download Template</p>
                            <p className="text-xs text-surface-400 mt-1">Use this CSV template to match the column format for the {activeCategory.name} category.</p>
                        </div>
                        <button type="button" onClick={handleDownloadTemplate} className="btn-secondary text-xs mt-1">
                            <Download className="w-3.5 h-3.5" /> Download Template .CSV
                        </button>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-sm font-medium text-surface-200">Select CSV File</label>
                        <div
                            onClick={() => !loading && fileInputRef.current?.click()}
                            className={`w-full p-6 rounded-xl border-2 border-dashed transition-all flex flex-col items-center justify-center gap-3 cursor-pointer
                        ${file ? 'border-primary-500/50 bg-primary-500/5' : 'border-surface-700 hover:border-surface-500 hover:bg-surface-800/50'}`}
                        >
                            <input type="file" ref={fileInputRef} accept=".csv" onChange={handleFileChange} className="hidden" />

                            <Upload className={`w-8 h-8 ${file ? 'text-primary-400' : 'text-surface-500'}`} />
                            <div className="text-center">
                                {file ? (
                                    <>
                                        <p className="text-sm font-medium text-primary-300">{file.name}</p>
                                        <p className="text-xs text-primary-400/70 mt-0.5">{(file.size / 1024).toFixed(1)} KB</p>
                                    </>
                                ) : (
                                    <>
                                        <p className="text-sm font-medium text-surface-300">Click to browse file</p>
                                        <p className="text-xs text-surface-500 mt-0.5">Max 5MB, format required .csv</p>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-4 sm:p-5 border-t border-surface-700/50 bg-surface-800/30 flex justify-end gap-3">
                    <button onClick={onClose} disabled={loading} className="px-4 py-2 rounded-lg text-sm font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800 transition-colors">
                        Cancel
                    </button>
                    <button
                        onClick={handleImport}
                        disabled={loading || !file}
                        className="btn-primary disabled:opacity-50"
                    >
                        {loading ? <div className="w-4 h-4 border-2 border-white/30 border-t-transparent rounded-full animate-spin" /> : <Upload className="w-4 h-4" />}
                        {loading ? 'Importing...' : 'Start Import'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
