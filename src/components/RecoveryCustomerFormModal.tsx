import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { RecoveryCustomer } from '../types';
import { formatTitleCase, formatTitleCaseTyping } from '../utils/format';

export interface RecoveryCustomerFormValues {
  customerCode?: string;
  name: string;
  mobile: string;
  village: string;
  address: string;
  monthlyEmi: number;
  totalEmis: number;
  expectedAmount: number;
  dueDate: string;
  notes: string;
}

interface RecoveryCustomerFormModalProps {
  open: boolean;
  editingCustomer: RecoveryCustomer | null;
  onSave: (values: RecoveryCustomerFormValues, existingId?: string) => void;
  onClose: () => void;
}

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:placeholder:text-[#6E7A63] dark:focus:border-[#C6FF33]';

const LABEL_CLASS =
  'mb-1.5 block text-sm font-medium text-slate-700 dark:text-[#DDE4D6]';

export function RecoveryCustomerFormModal({
  open,
  editingCustomer,
  onSave,
  onClose,
}: RecoveryCustomerFormModalProps) {
  const [customerCode, setCustomerCode] = useState('');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [monthlyEmi, setMonthlyEmi] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingCustomer) {
      setCustomerCode(editingCustomer.customerCode || '');
      setName(formatTitleCase(editingCustomer.name));
      setMobile(editingCustomer.mobile);
      setAddress(
        formatTitleCase(editingCustomer.address || editingCustomer.village || '')
      );
      const emiVal =
        editingCustomer.monthlyEmi && editingCustomer.monthlyEmi > 0
          ? editingCustomer.monthlyEmi
          : editingCustomer.expectedAmount;
      setMonthlyEmi(emiVal > 0 ? String(Math.round(emiVal)) : '');
      setDueDate(editingCustomer.dueDate);
      setNotes(
        formatTitleCase(editingCustomer.notes, { preserveNewlines: true })
      );
    } else {
      setCustomerCode('');
      setName('');
      setMobile('');
      setAddress('');
      setMonthlyEmi('');
      setDueDate('');
      setNotes('');
    }
    setError('');
  }, [open, editingCustomer]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const emiNum = Number(monthlyEmi);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formatTitleCase(name);
    const cleanMobile = mobile.replace(/\D/g, '');
    const cleanAddress = formatTitleCase(address);
    const cleanNotes = formatTitleCase(notes, { preserveNewlines: true });

    if (!cleanName) {
      setError('Please enter the customer name.');
      return;
    }
    if (cleanMobile.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!cleanAddress) {
      setError('Please enter the full address.');
      return;
    }
    if (!Number.isFinite(emiNum) || emiNum <= 0) {
      setError('Please enter a valid Monthly EMI Amount (₹).');
      return;
    }

    const roundedEmi = Math.round(emiNum);
    // Preserve existing totalEmis when editing; default to 1 for new accounts
    const preservedTotalEmis =
      editingCustomer?.totalEmis && editingCustomer.totalEmis >= 1
        ? Math.round(editingCustomer.totalEmis)
        : 1;

    onSave(
      {
        customerCode: customerCode.trim() || undefined,
        name: cleanName,
        mobile: cleanMobile,
        village: cleanAddress,
        address: cleanAddress,
        monthlyEmi: roundedEmi,
        totalEmis: preservedTotalEmis,
        expectedAmount: roundedEmi * preservedTotalEmis,
        dueDate,
        notes: cleanNotes,
      },
      editingCustomer?.id
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rec-cust-form-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-[#2B3A1B] dark:bg-[#171F0D]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-[#3A4D26]" />

        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6 dark:border-[#263318]">
          <div>
            <h2
              id="rec-cust-form-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {editingCustomer
                ? 'Edit Recovery Customer'
                : 'Add Recovery Customer'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A5B09A]">
              Independent database · EMI in normal Indian Rupees (₹)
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="rc-code" className={LABEL_CLASS}>
                  Customer ID
                </label>
                <input
                  id="rc-code"
                  type="text"
                  value={customerCode}
                  onChange={(e) => setCustomerCode(e.target.value)}
                  placeholder="Auto"
                  className={`${INPUT_CLASS} font-mono text-sm placeholder:font-sans`}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="rc-name" className={LABEL_CLASS}>
                  Customer Name{' '}
                  <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
                </label>
                <input
                  id="rc-name"
                  type="text"
                  autoCapitalize="words"
                  value={name}
                  onChange={(e) =>
                    setName(formatTitleCaseTyping(e.target.value))
                  }
                  onBlur={(e) => setName(formatTitleCase(e.target.value))}
                  placeholder="Full name"
                  className={INPUT_CLASS}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rc-mobile" className={LABEL_CLASS}>
                  Mobile Number{' '}
                  <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
                </label>
                <input
                  id="rc-mobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) =>
                    setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="10-digit number"
                  className={`${INPUT_CLASS} font-mono tabular-nums placeholder:font-sans`}
                  required
                />
              </div>

              <div>
                <label htmlFor="rc-due" className={LABEL_CLASS}>
                  Next Due Date
                </label>
                <input
                  id="rc-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="rc-address" className={LABEL_CLASS}>
                Full Address{' '}
                <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
              </label>
              <input
                id="rc-address"
                type="text"
                autoCapitalize="words"
                value={address}
                onChange={(e) =>
                  setAddress(formatTitleCaseTyping(e.target.value))
                }
                onBlur={(e) => setAddress(formatTitleCase(e.target.value))}
                placeholder="Door no., street, village"
                className={INPUT_CLASS}
                required
              />
            </div>

            <div>
              <label htmlFor="rc-emi" className={LABEL_CLASS}>
                Monthly EMI Amount (₹){' '}
                <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-lime-700 dark:text-[#C6FF33]">
                  ₹
                </span>
                <input
                  id="rc-emi"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={monthlyEmi}
                  onChange={(e) => setMonthlyEmi(e.target.value)}
                  placeholder="e.g., 4700"
                  className={`${INPUT_CLASS} pl-8 font-mono tabular-nums placeholder:font-sans`}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="rc-notes" className={LABEL_CLASS}>
                Notes (Optional)
              </label>
              <textarea
                id="rc-notes"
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
                placeholder="Reminder or landmark"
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
              {editingCustomer ? 'Save Changes' : 'Save Recovery Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
