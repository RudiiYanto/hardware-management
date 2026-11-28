'use client';
import { AlertTriangle, CheckCircle, X } from 'lucide-react';
import { createPortal } from 'react-dom';

interface ConfirmModalProps {
    open: boolean;
    title: string;
    message: string;
    type?: 'danger' | 'success';
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel: () => void;
}

export default function ConfirmModal({ open, title, message, type = 'danger', confirmText = 'Yes, Continue', cancelText = 'Cancel', onConfirm, onCancel }: ConfirmModalProps) {
    if (!open) return null;

    const isDanger = type === 'danger';

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && onCancel()}>
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm animate-fade-in" />
            <div className="relative bg-surface-900 border border-surface-700/60 rounded-2xl shadow-2xl shadow-black/50 w-full max-w-sm animate-scale-in">
                {/* Icon */}
                <div className="flex flex-col items-center pt-8 pb-2 px-6">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${isDanger ? 'bg-red-500/10 border border-red-500/20' : 'bg-emerald-500/10 border border-emerald-500/20'}`}>
                        {isDanger ? (
                            <AlertTriangle className="w-8 h-8 text-red-400" />
                        ) : (
                            <CheckCircle className="w-8 h-8 text-emerald-400" />
                        )}
                    </div>
                    <h3 className="text-lg font-semibold text-surface-100 text-center">{title}</h3>
                    <p className="text-sm text-surface-400 text-center mt-2 leading-relaxed">{message}</p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 p-6 pt-4">
                    <button
                        onClick={onCancel}
                        className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium text-surface-300 bg-surface-800 border border-surface-700/60 hover:bg-surface-700 hover:text-surface-100 transition-all"
                    >
                        {cancelText}
                    </button>
                    <button
                        onClick={onConfirm}
                        className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${isDanger
                            ? 'bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 hover:text-red-300'
                            : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30 hover:text-emerald-300'
                            }`}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
