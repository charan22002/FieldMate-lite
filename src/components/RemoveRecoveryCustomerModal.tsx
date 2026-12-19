import { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { RecoveryCustomerSummary } from '../types';
import { formatINR } from '../utils/format';

interface RemoveRecoveryCustomerModalProps {
  target: RecoveryCustomerSummary | null;
  onConfirm: (summary: RecoveryCustomerSummary) => void;
  onCancel: () => void;
}

export function RemoveRecoveryCustomerModal({
  target,
  onConfirm,
  onCancel,
}: RemoveRecoveryCustomerModalProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!target) {
      setVisible(false);
      return;
    }
    const raf = window.requestAnimationFrame(() => setVisible(true));
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleKey);
    };
  }, [target, onCancel]);

  if (!target) return null;

  const activeCount = target.entries.length;
  const reversedCount = target.reversedEntries?.length ?? 0;
  const totalHistoryCount = activeCount + reversedCount;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm transition-opacity duration-200 dark:bg-black/85 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="remove-recovery-title"
      onClick={onCancel}
    >
      <div
        className={`w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl transition-all duration-200 dark:border-[#C6FF33]/35 dark:bg-[#101A08] ${
          visible
            ? 'translate-y-0 scale-100 opacity-100'
            : 'translate-y-3 scale-95 opacity-0'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-red-200 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-400">
              <Trash2 className="h-5 w-5" />
            </span>
            <h2
              id="remove-recovery-title"
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Remove Recovery Customer?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation popup"
            className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:bg-[#171F0D] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-[#C6D1BC]">
          Are you sure you want to remove this customer from your Recovery list?
        </p>

        {/* Customer Details Card */}
        <div className="mt-4 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-[#2B3A1B] dark:bg-[#171F0D]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
              Customer Name
            </span>
            <span className="truncate text-right font-bold text-slate-900 dark:text-white">
              {target.customer.name}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
              Customer ID
            </span>
            <span className="rounded-lg border border-lime-300 bg-lime-100 px-2 py-0.5 font-mono text-xs font-bold text-lime-900 dark:border-[#C6FF33]/40 dark:bg-[#C6FF33]/15 dark:text-[#C6FF33]">
              {target.displayId}
            </span>
          </div>
        </div>

        {/* Standard Active Warning */}
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-orange-200 bg-orange-50 px-3.5 py-3 text-xs leading-relaxed text-orange-900 dark:border-orange-400/35 dark:bg-orange-500/10 dark:text-orange-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
          <p>
            <strong className="font-bold">Warning:</strong> This action will
            remove the customer&apos;s active EMI schedule and recovery records
            from your active list.
          </p>
        </div>

        {/* Extra Payment History Warning */}
        {totalHistoryCount > 0 && (
          <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-900 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200">
            <p className="font-bold text-red-700 dark:text-red-300">
              Payment History Found ({totalHistoryCount}{' '}
              {totalHistoryCount === 1 ? 'record' : 'records'})
            </p>
            <p className="mt-1">
              This customer has{' '}
              <strong className="font-semibold">
                {activeCount} active
                {reversedCount > 0 ? ` and ${reversedCount} reversed` : ''}
              </strong>{' '}
              payment {totalHistoryCount === 1 ? 'entry' : 'entries'} totalling{' '}
              <strong className="font-mono font-bold">
                {formatINR(target.totalCollected)}
              </strong>
              . Clicking <strong>Yes, Remove</strong> will permanently delete
              all recovery records for this customer and refresh your dashboard
              totals and DR Report.
            </p>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] w-full rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-[#C6FF33]/35 dark:bg-[#171F0D] dark:text-[#DDE4D6] dark:hover:border-[#C6FF33] dark:hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(target)}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 text-sm font-bold text-white transition-colors hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500"
          >
            <Trash2 className="h-4 w-4" />
            Yes, Remove
          </button>
        </div>
      </div>
    </div>
  );
}
