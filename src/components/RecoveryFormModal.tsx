import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  PAYMENT_MODES,
  PaymentMode,
  RecoveryCustomer,
  RecoveryEntry,
} from '../types';
import {
  formatINR,
  formatTitleCase,
  formatTitleCaseTyping,
  getCurrentMonthPrefix,
  getTodayISO,
} from '../utils/format';

export interface RecoveryFormValues {
  customerId: string;
  customerNameSnapshot: string;
  mobileSnapshot: string;
  villageSnapshot: string;
  amount: number;
  collectionDate: string;
  paymentMode: PaymentMode;
  receiptRef: string;
  notes: string;
}

interface RecoveryFormModalProps {
  open: boolean;
  recoveryCustomers: RecoveryCustomer[];
  existingRecoveries: RecoveryEntry[];
  editingEntry: RecoveryEntry | null;
  preselectedCustomerId?: string;
  onSave: (values: RecoveryFormValues, existingId?: string) => void;
  onClose: () => void;
}

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:placeholder:text-[#6E7A63] dark:focus:border-[#C6FF33]';

const LABEL_CLASS =
  'mb-1.5 block text-sm font-medium text-slate-700 dark:text-[#DDE4D6]';

export function RecoveryFormModal({
  open,
  recoveryCustomers,
  existingRecoveries,
  editingEntry,
  preselectedCustomerId,
  onSave,
  onClose,
}: RecoveryFormModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [collectionDate, setCollectionDate] = useState(getTodayISO());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [receiptRef, setReceiptRef] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const sortedCustomers = useMemo(
    () => [...recoveryCustomers].sort((a, b) => a.name.localeCompare(b.name)),
    [recoveryCustomers]
  );

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      setCustomerId(editingEntry.customerId);
      setAmountRupees(String(Math.round(editingEntry.amount)));
      setCollectionDate(editingEntry.collectionDate);
      setPaymentMode(editingEntry.paymentMode);
      setReceiptRef(editingEntry.receiptRef);
      setNotes(
        formatTitleCase(editingEntry.notes, { preserveNewlines: true })
      );
    } else {
      const initialId =
        preselectedCustomerId &&
        recoveryCustomers.some((c) => c.id === preselectedCustomerId)
          ? preselectedCustomerId
          : sortedCustomers[0]?.id ?? '';
      setCustomerId(initialId);
      setAmountRupees('');
      setCollectionDate(getTodayISO());
      setPaymentMode('Cash');
      setReceiptRef('');
      setNotes('');
    }
    setError('');
  }, [
    open,
    editingEntry,
    preselectedCustomerId,
    recoveryCustomers,
    sortedCustomers,
  ]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const selectedCustomer =
    recoveryCustomers.find((c) => c.id === customerId) || null;

  const balanceInfo = useMemo(() => {
    if (!selectedCustomer) return null;
    const currentMonth = (collectionDate || getTodayISO()).slice(0, 7);
    const activeMonthPrefix = currentMonth || getCurrentMonthPrefix();
    const otherEntries = existingRecoveries.filter(
      (r) =>
        r.customerId === selectedCustomer.id &&
        (!editingEntry || r.id !== editingEntry.id)
    );
    const monthlyEmi =
      selectedCustomer.monthlyEmi && selectedCustomer.monthlyEmi > 0
        ? selectedCustomer.monthlyEmi
        : selectedCustomer.expectedAmount;
    const paidThisCycle = otherEntries
      .filter((r) => r.collectionDate.startsWith(activeMonthPrefix))
      .reduce((sum, r) => sum + r.amount, 0);
    const cycleRemaining = Math.max(0, monthlyEmi - paidThisCycle);

    return {
      monthlyEmi,
      paidThisCycle,
      cycleRemaining,
    };
  }, [selectedCustomer, existingRecoveries, editingEntry, collectionDate]);

  if (!open) return null;

  const isDeletedCustomerEntry =
    Boolean(editingEntry) &&
    editingEntry?.customerId === customerId &&
    !selectedCustomer;

  const displayName = selectedCustomer
    ? selectedCustomer.name
    : isDeletedCustomerEntry
      ? editingEntry!.customerNameSnapshot
      : '';
  const displayMobile = selectedCustomer
    ? selectedCustomer.mobile
    : isDeletedCustomerEntry
      ? editingEntry!.mobileSnapshot
      : '';
  const displayAddress = selectedCustomer
    ? selectedCustomer.address || selectedCustomer.village
    : isDeletedCustomerEntry
      ? editingEntry!.villageSnapshot
      : '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountRupees.trim());

    if (!customerId || (!selectedCustomer && !isDeletedCustomerEntry)) {
      setError('Please select a recovery customer.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid EMI payment amount in Rupees.');
      return;
    }
    if (!collectionDate) {
      setError('Please select the collection date.');
      return;
    }

    onSave(
      {
        customerId,
        customerNameSnapshot: displayName,
        mobileSnapshot: displayMobile,
        villageSnapshot: displayAddress,
        amount: Math.round(numericAmount),
        collectionDate,
        paymentMode,
        receiptRef: receiptRef.trim(),
        notes: formatTitleCase(notes, { preserveNewlines: true }),
      },
      editingEntry?.id
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recovery-form-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-[#2B3A1B] dark:bg-[#171F0D]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-[#3A4D26]" />

        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6 dark:border-[#263318]">
          <div>
            <h2
              id="recovery-form-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {editingEntry ? 'Edit EMI Payment' : 'Record EMI Payment'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A5B09A]">
              Individual EMI collection in normal Indian Rupees (₹)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:bg-[#101A08] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
          noValidate
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-400/40 dark:bg-red-500/15 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="rec-customer" className={LABEL_CLASS}>
                Recovery Customer{' '}
                <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
              </label>
              <select
                id="rec-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className={INPUT_CLASS}
                required
              >
                {sortedCustomers.length === 0 && !editingEntry && (
                  <option value="" className="bg-white dark:bg-[#101A08]">
                    No recovery customers yet
                  </option>
                )}
                {editingEntry &&
                  !recoveryCustomers.some(
                    (c) => c.id === editingEntry.customerId
                  ) && (
                    <option
                      value={editingEntry.customerId}
                      className="bg-white dark:bg-[#101A08]"
                    >
                      {editingEntry.customerNameSnapshot} (Archived)
                    </option>
                  )}
                {sortedCustomers.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    className="bg-white dark:bg-[#101A08]"
                  >
                    {c.customerCode ? `${c.customerCode} · ` : ''}
                    {c.name} — {c.address || c.village}
                  </option>
                ))}
              </select>
            </div>

            {balanceInfo && (
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-3.5 text-center dark:border-[#2B3A1B] dark:bg-[#101A08]">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-[#A5B09A]">
                    Monthly EMI
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatINR(balanceInfo.monthlyEmi)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-[#A5B09A]">
                    Paid (This Month)
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-[#C6FF33]">
                    {formatINR(balanceInfo.paidThisCycle)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-[#A5B09A]">
                    EMI Balance
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-orange-600 dark:text-orange-400">
                    {formatINR(balanceInfo.cycleRemaining)}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rec-amount" className={LABEL_CLASS}>
                  Amount Collected (₹){' '}
                  <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-lime-700 dark:text-[#C6FF33]">
                    ₹
                  </span>
                  <input
                    id="rec-amount"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    placeholder="e.g., 4700"
                    className={`${INPUT_CLASS} pl-8 font-mono tabular-nums placeholder:font-sans`}
                    required
                  />
                </div>
                {balanceInfo && balanceInfo.cycleRemaining > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setAmountRupees(
                        String(Math.round(balanceInfo.cycleRemaining))
                      )
                    }
                    className="mt-2 rounded-lg border border-lime-300 bg-lime-100 px-2.5 py-1 text-xs font-semibold text-lime-900 hover:bg-lime-200 dark:border-[#C6FF33]/35 dark:bg-[#C6FF33]/10 dark:text-[#C6FF33] dark:hover:bg-[#C6FF33]/20"
                  >
                    Fill EMI balance: {formatINR(balanceInfo.cycleRemaining)}
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="rec-date" className={LABEL_CLASS}>
                  Collection Date{' '}
                  <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
                </label>
                <input
                  id="rec-date"
                  type="date"
                  value={collectionDate}
                  onChange={(e) => setCollectionDate(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rec-mode" className={LABEL_CLASS}>
                  Payment Mode
                </label>
                <select
                  id="rec-mode"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className={INPUT_CLASS}
                >
                  {PAYMENT_MODES.map((m) => (
                    <option
                      key={m}
                      value={m}
                      className="bg-white dark:bg-[#101A08]"
                    >
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="rec-ref" className={LABEL_CLASS}>
                  Receipt / UTR (Optional)
                </label>
                <input
                  id="rec-ref"
                  type="text"
                  value={receiptRef}
                  onChange={(e) => setReceiptRef(e.target.value)}
                  placeholder="Receipt no. or UTR"
                  className={`${INPUT_CLASS} font-mono placeholder:font-sans`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="rec-notes" className={LABEL_CLASS}>
                Notes (Optional)
              </label>
              <textarea
                id="rec-notes"
                rows={2}
                autoCapitalize="words"
                value={notes}
                onChange={(e) =>
                  setNotes(
                    formatTitleCaseTyping(e.target.value, {
                      preserveNewlines: true,
                    })
                  )
                }
                onBlur={(e) =>
                  setNotes(
                    formatTitleCase(e.target.value, { preserveNewlines: true })
                  )
                }
                placeholder="Partial payment remark"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:placeholder:text-[#6E7A63] dark:focus:border-[#C6FF33]"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 pb-safe sm:flex-row sm:justify-end sm:px-6 dark:border-[#263318] dark:bg-[#101A08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] w-full rounded-2xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-100 sm:w-auto dark:border-[#2F401E] dark:bg-[#171F0D] dark:text-white dark:hover:bg-[#1F2C12]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[48px] w-full rounded-2xl bg-[#C6FF33] px-6 text-sm font-bold text-[#0A0F05] hover:bg-[#b8f028] sm:w-auto"
            >
              {editingEntry ? 'Save Changes' : 'Record Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
