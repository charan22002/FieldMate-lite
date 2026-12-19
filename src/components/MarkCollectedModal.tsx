import { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import {
  PAYMENT_MODES,
  PaymentMode,
  RecoveryCustomerSummary,
} from '../types';
import {
  formatINR,
  formatTitleCase,
  formatTitleCaseTyping,
  getTodayISO,
} from '../utils/format';

export interface MarkCollectedValues {
  customerId: string;
  amount: number;
  collectionDate: string;
  paymentMode: PaymentMode;
  receiptRef: string;
  notes: string;
}

interface MarkCollectedModalProps {
  target: RecoveryCustomerSummary | null;
  onConfirm: (values: MarkCollectedValues) => void;
  onClose: () => void;
}

export function MarkCollectedModal({
  target,
  onConfirm,
  onClose,
}: MarkCollectedModalProps) {
  const [amountInput, setAmountInput] = useState('');
  const [collectionDate, setCollectionDate] = useState(getTodayISO());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [receiptRef, setReceiptRef] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!target) return;
    const defaultAmt =
      target.cycleRemaining > 0 ? target.cycleRemaining : target.monthlyEmi;
    setAmountInput(defaultAmt > 0 ? String(Math.round(defaultAmt)) : '');
    setCollectionDate(getTodayISO());
    setPaymentMode('Cash');
    setReceiptRef('');
    setNotes('');
    setError('');
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, onClose]);

  if (!target) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.round(Number(amountInput));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid amount received greater than ₹0.');
      return;
    }
    if (!collectionDate || collectionDate.length !== 10) {
      setError('Select a valid collection date.');
      return;
    }

    onConfirm({
      customerId: target.customer.id,
      amount: numericAmount,
      collectionDate,
      paymentMode,
      receiptRef: receiptRef.trim().slice(0, 80),
      notes: formatTitleCase(notes).slice(0, 500),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mark-collected-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-[#2B3A1B] dark:bg-[#171F0D]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-[#3A4D26]" />

        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#263318]">
          <div className="min-w-0">
            <h2
              id="mark-collected-title"
              className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-[#C6FF33]" />
              Mark as Collected
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-[#A5B09A]">
              {target.customer.name} · Remaining:{' '}
              {formatINR(target.cycleRemaining || target.monthlyEmi)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:bg-[#101A08] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-5" noValidate>
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-300"
            >
              {error}
            </p>
          )}

          <div>
            <label
              htmlFor="mark-collected-amount"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#DDE4D6]"
            >
              Actual Amount Received (₹)
            </label>
            <input
              id="mark-collected-amount"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. 5000"
              className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 font-mono text-base font-bold text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-[#C6FF33] dark:focus:border-[#C6FF33]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="mark-collected-date"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#DDE4D6]"
              >
                Collection Date
              </label>
              <input
                id="mark-collected-date"
                type="date"
                value={collectionDate}
                onChange={(e) => {
                  setCollectionDate(e.target.value);
                  if (error) setError('');
                }}
                className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
              />
            </div>

            <div>
              <label
                htmlFor="mark-collected-mode"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#DDE4D6]"
              >
                Payment Mode
              </label>
              <select
                id="mark-collected-mode"
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="mark-collected-ref"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#DDE4D6]"
            >
              Receipt / Ref No. (Optional)
            </label>
            <input
              id="mark-collected-ref"
              type="text"
              maxLength={80}
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              placeholder="UPI ref or receipt number"
              className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
            />
          </div>

          <div>
            <label
              htmlFor="mark-collected-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-[#DDE4D6]"
            >
              Notes (Optional)
            </label>
            <input
              id="mark-collected-notes"
              type="text"
              autoCapitalize="words"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(formatTitleCaseTyping(e.target.value))}
              onBlur={(e) => setNotes(formatTitleCase(e.target.value))}
              placeholder="Status updated from Pending to Collected"
              className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-2xl border border-slate-300 bg-slate-50 px-5 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:hover:bg-[#1F2C12]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[46px] rounded-2xl bg-[#C6FF33] px-5 text-sm font-bold text-[#0A0F05] hover:bg-[#b8f028]"
            >
              Save Collection
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
