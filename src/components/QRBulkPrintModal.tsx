'use client';

import { createPortal } from 'react-dom';
import { useState, useEffect } from 'react';
import { X, Printer, Loader2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { HardwareItem, Category } from '@/lib/types';

interface QRBulkPrintModalProps {
    items: HardwareItem[];
    categories: Category[];
    onClose: () => void;
}

export default function QRBulkPrintModal({ items, categories, onClose }: QRBulkPrintModalProps) {
    const [mounted, setMounted] = useState(false);
    const [localIp, setLocalIp] = useState('');

    useEffect(() => {
        setMounted(true);
        document.body.style.overflow = 'hidden';
        fetch('/api/network').then(r => r.json()).then(d => setLocalIp(d.ip)).catch(() => {});
        return () => { document.body.style.overflow = ''; };
    }, []);

    if (!mounted) return null;

    return createPortal(
        <div className="modal-overlay">
            <style dangerouslySetInnerHTML={{
                __html: `
                @media print {
                    /* Hide everything in the body except for the modal-overlay */
                    body > *:not(.modal-overlay) {
                        display: none !important;
                    }

                    body, html {
                        overflow: visible !important;
                        height: auto !important;
                        background: white !important;
                    }
                    
                    /* Reset all modal containers so they don't clip the content */
                    .modal-overlay {
                        position: static !important;
                        background: transparent !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        display: block !important;
                        visibility: visible !important;
                    }

                    .modal-content, .modal-body {
                        position: static !important;
                        overflow: visible !important;
                        max-height: none !important;
                        height: auto !important;
                        background: transparent !important;
                        border: none !important;
                        box-shadow: none !important;
                        padding: 0 !important;
                        margin: 0 !important;
                        visibility: visible !important;
                    }

                    .print-section {
                        visibility: visible !important;
                        position: static !important;
                        margin: 0 !important;
                        display: flex !important;
                        flex-wrap: wrap !important;
                        justify-content: flex-start !important;
                        align-items: flex-start !important;
                        gap: 15px !important;
                        min-width: 100% !important;
                        background-color: white !important;
                        color: black !important;
                    }
                    
                    .print-section * { 
                        visibility: visible !important; 
                    }

                    .no-print { display: none !important; }

                    @page { margin: 10mm; size: auto; }
                    
                    .label-box {
                        page-break-inside: avoid;
                        margin-bottom: 5px;
                        border: 2px solid black !important;
                    }
                }
            `}} />
            <div className="modal-content max-w-5xl w-full mx-auto relative flex flex-col overflow-hidden" style={{ maxHeight: '85vh' }}>
                <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-surface-700/40 no-print">
                    <div>
                        <h2 className="text-lg font-semibold text-surface-100">Bulk QR Print Preview</h2>
                        <p className="text-xs text-surface-500 mt-0.5">Printing {items.length} Asset QR labels</p>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-lg hover:bg-surface-700/40 text-surface-500 hover:text-surface-200 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="modal-body flex-1 overflow-y-auto bg-surface-950/20 p-8 flex justify-center">
                    <div className="print-section flex w-full flex-wrap gap-4 items-start justify-center h-auto">
                        {items.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-gray-500 w-full no-print">
                                <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary-500" />
                                <p>Loading asset data...</p>
                            </div>
                        ) : (
                            items.map(item => {
                                const cat = categories.find(c => String(c.id) === String(item.category_id));
                                if (!cat) return null;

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

                                return (
                                    <div key={item.id} className="label-box text-center border-2 border-black rounded-xl p-3 shadow mx-auto w-fit text-black flex flex-col items-center" style={{ minWidth: '220px', maxWidth: '240px', backgroundColor: '#fff' }}>
                                        <p className="font-extrabold text-[11px] sm:text-xs mb-2 uppercase tracking-wide px-1">PT Giken Precision Indonesia</p>
                                        <div className="bg-white p-1 rounded-xl mb-2 inline-block border border-gray-200">
                                            <QRCodeSVG value={qrData} size={110} level="M" includeMargin={false} bgColor="#ffffff" fgColor="#000000" />
                                        </div>
                                        <p className="font-extrabold text-[14px] sm:text-[15px] tracking-wider mb-0.5">{item.asset_number}</p>
                                        <p className="text-[10px] sm:text-[11px] font-bold text-gray-800 uppercase">{cat.name}</p>
                                        
                                        {specs.length > 0 && (
                                            <div className="mt-2 pt-2 border-t border-gray-300 w-full text-left text-[9px] sm:text-[10px] leading-tight text-gray-700">
                                                {specs.map((spec, i) => (
                                                    <div key={i} className="truncate font-medium py-[0.5px]">{spec}</div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="modal-footer flex items-center justify-end px-6 py-4 border-t border-surface-700/30 bg-surface-900/50 no-print">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-surface-300 hover:bg-surface-800 rounded-lg transition-colors mr-3">Cancel</button>
                    <button onClick={() => window.print()} disabled={items.length === 0} className="px-5 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg font-medium text-sm inline-flex items-center gap-2 transition-colors">
                        <Printer className="w-4 h-4" /> Print {items.length} Labels
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
