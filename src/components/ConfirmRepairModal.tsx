'use client';
import { createPortal } from 'react-dom';
import { HardwareItem } from '@/lib/types';
import { CheckCircle, XCircle, FileText } from 'lucide-react';
import { useState, useEffect } from 'react';

interface ConfirmRepairModalProps {
    open: boolean;
    item: HardwareItem | null;
    status: 'active' | 'completed' | 'disposed'; // Allow multiple status types if needed
    onConfirm: (reason: string) => void;
    onCancel: () => void;
    isSubmitting?: boolean;
}

export default function ConfirmRepairModal({ open, item, status, onConfirm, onCancel, isSubmitting = false }: ConfirmRepairModalProps) {
    const [reason, setReason] = useState('');
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (open) {
            setReason('');
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    if (!mounted || !open || !item) return null;

    const isSuccess = status === 'active' || status === 'completed';

    return createPortal(
        <div className="modal-overlay print:hidden" onClick={(e) => e.target === e.currentTarget && onCancel()}>
            <div className="modal-content p-6 w-full max-w-md mx-auto relative flex flex-col animate-scale-in">
                <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                    {isSuccess ? <CheckCircle className="text-emerald-400 w-5 h-5" /> : <XCircle className="text-red-400 w-5 h-5" />}
                    <span className="text-surface-100">{isSuccess ? 'Confirm Repair Done' : 'Confirm Action'}</span>
                </h3>
                <p className="text-sm text-surface-400 mb-5 leading-relaxed">
                    Please write down the constraints/analysis related to asset <code className="text-primary-300 font-bold bg-primary-900/30 px-1.5 py-0.5 rounded whitespace-nowrap">{item.asset_number}</code>
                    {" "}as proof on the handover letter / maintenance report.
                </p>

                <div className="mb-6 flex-1">
                    <label className="text-sm font-semibold text-surface-300 mb-2 block">Job Notes / Damage Analysis</label>
                    <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Example: Replaced the power IC component, device works..."
                        className="textarea-field min-h-[120px]"
                        autoFocus
                    />
                </div>

                <div className="flex items-center justify-end gap-3 mt-auto border-t border-surface-700/40 pt-4">
                    <button
                        onClick={onCancel}
                        disabled={isSubmitting}
                        className="px-4 py-2 bg-surface-800 text-surface-300 rounded-lg text-xs font-bold hover:bg-surface-700 transition-colors disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => onConfirm(reason)}
                        disabled={!reason.trim() || isSubmitting}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${isSuccess ? 'bg-emerald-500 text-surface-950 hover:bg-emerald-400 focus:ring-4 focus:ring-emerald-500/20' : 'bg-red-500 text-white hover:bg-red-400 focus:ring-4 focus:ring-red-500/20'} disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2`}
                    >
                        <FileText className="w-4 h-4" /> {isSubmitting ? 'Processing...' : 'Submit & Save Data'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
