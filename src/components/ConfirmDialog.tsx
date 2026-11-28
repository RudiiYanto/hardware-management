'use client';

import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  onConfirm: () => void;
  onCancel: () => void;
}

const variantStyles = {
  danger: {
    icon: 'bg-red-500/15 text-red-400 border-red-500/25',
    button: 'bg-red-600 hover:bg-red-700 text-white',
  },
  warning: {
    icon: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    button: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  info: {
    icon: 'bg-primary-500/15 text-primary-400 border-primary-500/25',
    button: 'bg-primary-600 hover:bg-primary-700 text-white',
  },
};

export default function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'danger', onConfirm, onCancel }: ConfirmDialogProps) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
      window.addEventListener('keydown', handleKey);
      return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', handleKey); };
    }
  }, [open, onCancel]);

  if (!open) return null;

  const styles = variantStyles[variant];
  const IconComponent = variant === 'danger' ? Trash2 : AlertTriangle;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" onClick={onCancel}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-surface-950/70 backdrop-blur-sm" />

      {/* Dialog */}
      <div
        className="relative w-full max-w-sm bg-surface-900 border border-surface-700/50 rounded-2xl shadow-2xl shadow-black/50 animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-6">
          {/* Icon */}
          <div className="flex justify-center mb-4">
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center ${styles.icon}`}>
              <IconComponent className="w-6 h-6" />
            </div>
          </div>

          {/* Title */}
          <h3 className="text-lg font-bold text-surface-100 text-center mb-2">
            {title || (variant === 'danger' ? 'Delete Confirmation' : 'Confirm Action')}
          </h3>

          {/* Message */}
          <p className="text-sm text-surface-400 text-center leading-relaxed">
            {message}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 px-6 pb-6">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 border border-surface-700/50 text-surface-300 text-sm font-semibold transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${styles.button}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
