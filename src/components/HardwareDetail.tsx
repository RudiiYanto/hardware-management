'use client';

import { createPortal } from 'react-dom';
import { useState, useEffect } from 'react';
import { X, Edit, Trash2, Copy, CheckCircle, QrCode, Download, Printer } from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import DynamicIcon from './DynamicIcon';
import { HardwareItem, Category } from '@/lib/types';

interface HardwareDetailProps { item: HardwareItem; category: Category; onClose: () => void; onEdit: () => void; onDelete: () => void; readOnly?: boolean; }

const statusLabels: Record<string, string> = { active: 'Active', inactive: 'Inactive', maintenance: 'Repaired', disposed: 'Disposed', lost: 'Lost' };
const conditionLabels: Record<string, string> = { excellent: 'Excellent', good: 'Good', fair: 'Fair', poor: 'Poor', broken: 'Broken' };

function getStatusBadgeClass(s: string) { return `px-3 py-1.5 rounded-lg flex items-center justify-center text-[13px] font-bold shadow-sm badge-${s}`; }
function getConditionBadgeClass(c: string) {
    const m: Record<string, string> = {
        excellent: 'bg-emerald-500/12 text-emerald-400 border border-emerald-500/20',
        good: 'bg-blue-500/12 text-blue-400 border border-blue-500/20',
        fair: 'bg-amber-500/12 text-amber-400 border border-amber-500/20',
        poor: 'bg-orange-500/12 text-orange-400 border border-orange-500/20',
        broken: 'bg-red-500/12 text-red-400 border border-red-500/20',
    };
    return `px-3 py-1.5 rounded-lg flex items-center justify-center text-[13px] font-bold shadow-sm ${m[c] || 'badge-inactive'}`;
}

export default function HardwareDetail({ item, category, onClose, onEdit, onDelete, readOnly }: HardwareDetailProps) {
    const [copied, setCopied] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [showQR, setShowQR] = useState(false);
    const [showPrintPreview, setShowPrintPreview] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [localIp, setLocalIp] = useState('');

    useEffect(() => {
        setMounted(true);
        document.body.style.overflow = 'hidden';
        fetch('/api/network').then(r => r.json()).then(d => setLocalIp(d.ip)).catch(() => {});
        return () => { document.body.style.overflow = ''; };
    }, []);

    const copyAssetNumber = async () => {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(item.asset_number);
            } else {
                // Fallback for non-HTTPS contexts (e.g., http://10.0.2.212:3001)
                const textArea = document.createElement('textarea');
                textArea.value = item.asset_number;
                textArea.style.position = 'fixed';
                textArea.style.left = '-9999px';
                textArea.style.top = '-9999px';
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const handleDownloadQR = () => {
        const canvas = document.getElementById('qr-canvas-' + item.id) as HTMLCanvasElement;
        if (!canvas) return;
        const url = canvas.toDataURL("image/png");
        const a = document.createElement('a'); a.href = url; a.download = `QR-${item.asset_number}.png`; a.click();
    };

    const handlePrintQR = () => {
        setShowPrintPreview(true);
    };

    if (!mounted) return null;

    // Format teks sederhana yang dijamin terbaca oleh semua jenis scanner (tanpa karakter unik/unicode)
    // Set the IP manually exactly as requested by user
    let qrData = '';
    if (typeof window !== 'undefined') {
        qrData = `http://10.0.2.212:3001/asset/${item.asset_number}`;
    } else {
        qrData = `/asset/${item.asset_number}`;
    }

    const specs: string[] = [];
    if (item.data['brand']) specs.push(`Brand : ${item.data['brand']}`);
    if (item.data['processor']) specs.push(`Processor : ${item.data['processor']}`);
    if (item.data['ram_gb']) specs.push(`RAM: ${item.data['ram_gb']}GB`);
    if (item.data['storage_capacity'] || item.data['storage_type']) {
        specs.push(`Storage: ${item.data['storage_capacity'] || item.data['storage_type']}`);
    }
    if (item.data['ip_address']) specs.push(`IP: ${item.data['ip_address']}`);
    if (item.data['location']) specs.push(`Location : ${item.data['location']}`);
    if (item.data['department']) specs.push(`Department : ${item.data['department']}`);

    if (showPrintPreview) {
        return createPortal(
            <div className="modal-overlay">
                <style dangerouslySetInnerHTML={{
                    __html: `
                    @media print {
                        body, html {
                            overflow: visible !important;
                            height: auto !important;
                        }
                        body * { visibility: hidden; }
                        
                        /* Reset all modal containers so they don't clip the content */
                        .modal-overlay, .modal-content, .modal-body {
                            position: static !important;
                            overflow: visible !important;
                            max-height: none !important;
                            height: auto !important;
                            background: transparent !important;
                            border: none !important;
                            box-shadow: none !important;
                            padding: 0 !important;
                            margin: 0 !important;
                        }

                        .print-section, .print-section * { visibility: visible; }
                        .print-section {
                            position: absolute;
                            left: 50% !important;
                            top: 50% !important;
                            transform: translate(-50%, -50%) !important;
                            margin: 0 !important;
                            display: flex !important;
                            justify-content: center !important;
                            align-items: center !important;
                            border: none !important; /* Let print margin handle edges */
                        }
                        .no-print { display: none !important; }
                    }
                `}} />
                <div className="modal-content max-w-2xl w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '85vh' }}>
                    <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40 no-print">
                        <div>
                            <h2 className="text-lg font-semibold text-surface-100">Document Preview</h2>
                            <p className="text-xs text-surface-500 mt-0.5">Hardware & Asset Management System</p>
                        </div>
                        <button onClick={() => setShowPrintPreview(false)} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="modal-body flex-1 overflow-y-auto bg-surface-950/20 flex items-center justify-center p-8">
                        {/* Area Print: Dipaksa rata tengah di modal dan di media print */}
                        <div className="print-section bg-white text-black text-center border-2 border-black rounded-xl p-8 shadow-2xl mx-auto w-fit" style={{ minWidth: '320px' }}>
                            <p className="font-extrabold text-base mb-4 uppercase tracking-wide">PT Giken Precision Indonesia</p>
                            <div className="bg-white p-2 rounded-xl mb-4 inline-block">
                                <QRCodeSVG id={`qr-canvas-print-${item.id}`} value={qrData} size={200} level="M" includeMargin={false} bgColor="#ffffff" fgColor="#000000" />
                            </div>
                            <p className="font-extrabold text-xl tracking-wider mb-1 mt-2">{item.asset_number}</p>
                            <p className="text-sm font-medium text-gray-700 mb-2">{category.name}</p>
                            
                            {specs.length > 0 && (
                                <div className="mt-4 pt-4 border-t border-gray-300 w-full text-left text-sm leading-snug text-gray-700 flex flex-col gap-0.5">
                                    {specs.map((spec, i) => (
                                        <div key={i} className="font-medium">{spec}</div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="modal-footer flex items-center justify-end px-6 py-4 border-t border-surface-700/30 bg-surface-900/50 no-print">
                        <button onClick={() => setShowPrintPreview(false)} className="px-4 py-2 text-sm font-medium text-surface-300 hover:bg-surface-800 rounded-lg transition-colors mr-3">Cancel</button>
                        <button onClick={() => window.print()} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-medium text-sm inline-flex items-center gap-2 transition-colors">
                            <Printer className="w-4 h-4" /> Print Document
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        );
    }

    return createPortal(
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal-content max-w-2xl w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '65vh' }}>
                <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600/20 to-primary-800/10 flex items-center justify-center">
                            <DynamicIcon name={category.icon} className="w-5 h-5 text-primary-400" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-surface-100">Hardware Details</h2>
                            <p className="text-xs text-surface-500">{category.name}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors"><X className="w-5 h-5" /></button>
                </div>

                <div className="modal-body px-6 py-5 space-y-5 flex-1 overflow-y-auto" style={{ minHeight: 0 }}>
                    <div className="flex flex-wrap items-center gap-3">
                        <button onClick={copyAssetNumber}
                            className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary-600/10 border border-primary-500/20 rounded-lg text-primary-400 font-mono text-sm hover:bg-primary-600/15 transition-colors">
                            {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {item.asset_number}
                        </button>
                        <button onClick={() => setShowQR(!showQR)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-500/10 border border-sky-500/20 rounded-lg text-sky-400 font-medium text-sm hover:bg-sky-500/15 transition-colors">
                            <QrCode className="w-3.5 h-3.5" /> QR Code
                        </button>
                        <span className={getStatusBadgeClass(item.status)}>{statusLabels[item.status]}</span>
                        <span className={getConditionBadgeClass(item.condition)}>{conditionLabels[item.condition]}</span>
                    </div>

                    {showQR && (
                        <div className="p-4 rounded-xl bg-surface-800/40 border border-surface-700/30 flex flex-col sm:flex-row items-center gap-6 animate-fade-in shadow-inner">
                            <div className="p-2 bg-white rounded-xl shadow-sm relative overflow-hidden flex-shrink-0">
                                <QRCodeCanvas id={`qr-canvas-${item.id}`} value={qrData} size={200} level="M" includeMargin={true} bgColor="#ffffff" fgColor="#000000" />
                            </div>
                            <div className="flex flex-col gap-3 w-full sm:w-auto">
                                <div>
                                    <h3 className="text-sm font-semibold text-surface-200">Asset Label QR</h3>
                                    <p className="text-xs text-surface-400 mt-1">Scan this QR to quickly view asset identity and specifications on a mobile device.</p>
                                </div>
                                <div className="flex gap-2 mt-2">
                                    <button onClick={handleDownloadQR} className="btn-secondary flex-1 sm:flex-none justify-center px-4 py-2 text-xs font-medium"><Download className="w-3.5 h-3.5" /> Download</button>
                                    <button onClick={handlePrintQR} className="btn-primary flex-1 sm:flex-none justify-center px-4 py-2 text-xs font-medium"><Printer className="w-3.5 h-3.5" /> Print Label</button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {category.fields.map(field => {
                            const value = item.data[field.key];
                            if (!value && value !== 0) return null;
                            return (
                                <div key={field.key} className={`p-3 rounded-xl bg-surface-800/40 border border-surface-700/30 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}>
                                    <p className="text-xs text-surface-500 mb-1">{field.label}</p>
                                    <p className="text-sm text-surface-200 font-medium break-words">
                                        {field.type === 'number' && field.key === 'purchase_price' ? `Rp ${Number(value).toLocaleString('en-US')}` : String(value)}
                                    </p>
                                </div>
                            );
                        })}
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-surface-700/30">
                        <div className="p-3 rounded-xl bg-surface-800/30">
                            <p className="text-xs text-surface-500 mb-1">Created</p>
                            <p className="text-xs text-surface-300">{new Date(item.created_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-surface-800/30">
                            <p className="text-xs text-surface-500 mb-1">Last Updated</p>
                            <p className="text-xs text-surface-300">{new Date(item.updated_at).toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</p>
                        </div>
                    </div>
                </div>

                {!readOnly && (
                    <div className="modal-footer flex items-center justify-between px-6 py-4 border-t border-surface-700/30 bg-surface-900/50">
                        {confirmDelete ? (
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-red-400">Are you sure?</span>
                                <button onClick={onDelete} className="btn-danger text-xs px-3 py-1.5">Yes</button>
                                <button onClick={() => setConfirmDelete(false)} className="btn-secondary text-xs px-3 py-1.5">Cancel</button>
                            </div>
                        ) : (
                            <button onClick={() => setConfirmDelete(true)} className="btn-danger"><Trash2 className="w-4 h-4" /> Delete</button>
                        )}
                        <button onClick={onEdit} className="btn-primary"><Edit className="w-4 h-4" /> Edit</button>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
}
