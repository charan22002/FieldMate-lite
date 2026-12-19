import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  Customer,
  CustomerStatus,
  CustomerType,
  LEAD_SOURCES,
  LeadSource,
  PROPERTY_TYPES,
  PropertyType,
} from '../types';
import {
  formatINR,
  formatLakhs,
  formatTitleCase,
  formatTitleCaseTyping,
  lakhsToRupees,
  rupeesToLakhsInput,
} from '../utils/format';

export interface CustomerFormValues {
  customerCode?: string;
  name: string;
  mobile: string;
  address: string;
  village: string;
  customerType: CustomerType;
  propertyType: PropertyType;
  requiredLoanAmount: number;
  leadSource: LeadSource;
  status: CustomerStatus;
  nextFollowUpDate: string;
  notes: string;
}

interface CustomerFormModalProps {
  open: boolean;
  editingCustomer: Customer | null;
  onSave: (values: CustomerFormValues, existingId?: string) => void;
  onClose: () => void;
}

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:placeholder:text-[#6E7A63] dark:focus:border-[#C6FF33]';

const LABEL_CLASS =
  'mb-1.5 block text-sm font-medium text-slate-700 dark:text-[#DDE4D6]';

export function CustomerFormModal({
  open,
  editingCustomer,
  onSave,
  onClose,
}: CustomerFormModalProps) {
  const [customerCode, setCustomerCode] = useState('');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [village, setVillage] = useState('');
  const [customerType, setCustomerType] =
    useState<CustomerType>('Business Owner');
  const [propertyType, setPropertyType] = useState<PropertyType>('Residential');
  const [loanLakhs, setLoanLakhs] = useState('');
  const [leadSource, setLeadSource] = useState<LeadSource>('Direct Visit');
  const [status, setStatus] = useState<CustomerStatus>('New');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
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
      setVillage(formatTitleCase(editingCustomer.village));
      setCustomerType(editingCustomer.customerType);
      setPropertyType(editingCustomer.propertyType);
      setLoanLakhs(rupeesToLakhsInput(editingCustomer.requiredLoanAmount));
      setLeadSource(editingCustomer.leadSource);
      setStatus(editingCustomer.status);
      setNextFollowUpDate(editingCustomer.nextFollowUpDate);
      setNotes(formatTitleCase(editingCustomer.notes, { preserveNewlines: true }));
    } else {
      setCustomerCode('');
      setName('');
      setMobile('');
      setAddress('');
      setVillage('');
      setCustomerType('Business Owner');
      setPropertyType('Residential');
      setLoanLakhs('');
      setLeadSource('Direct Visit');
      setStatus('New');
      setNextFollowUpDate('');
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

  const previewRupees = lakhsToRupees(loanLakhs);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formatTitleCase(name);
    const cleanMobile = mobile.replace(/\D/g, '');
    const cleanVillage = formatTitleCase(village);
    const cleanAddress = formatTitleCase(address) || cleanVillage;
    const cleanNotes = formatTitleCase(notes, { preserveNewlines: true });
    const trimmedLakhs = loanLakhs.trim();
    const parsedLakhs = trimmedLakhs === '' ? 0 : Number(trimmedLakhs);

    if (!cleanName) {
      setError('Please enter the customer name.');
      return;
    }
    if (cleanMobile.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!cleanVillage) {
      setError('Please enter the village.');
      return;
    }
    if (!Number.isFinite(parsedLakhs) || parsedLakhs < 0) {
      setError('Please enter a valid loan amount in Lakhs.');
      return;
    }

    onSave(
      {
        customerCode: customerCode.trim() || undefined,
        name: cleanName,
        mobile: cleanMobile,
        address: cleanAddress,
        village: cleanVillage,
        customerType,
        propertyType,
        requiredLoanAmount: lakhsToRupees(parsedLakhs),
        leadSource,
        status,
        nextFollowUpDate,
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
      aria-labelledby="customer-form-title"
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
              id="customer-form-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {editingCustomer ? 'Edit Customer' : 'Add Customer'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#A5B09A]">
              Required loan amount in Lakhs (5 = ₹5 L, 7.5 = ₹7.5 L)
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
              <label htmlFor="cust-name" className={LABEL_CLASS}>
                Customer Name{' '}
                <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
              </label>
              <input
                id="cust-name"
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cust-mobile" className={LABEL_CLASS}>
                  Mobile Number{' '}
                  <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
                </label>
                <input
                  id="cust-mobile"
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
                <label htmlFor="cust-village" className={LABEL_CLASS}>
                  Village{' '}
                  <span className="text-lime-700 dark:text-[#C6FF33]">*</span>
                </label>
                <input
                  id="cust-village"
                  type="text"
                  autoCapitalize="words"
                  value={village}
                  onChange={(e) =>
                    setVillage(formatTitleCaseTyping(e.target.value))
                  }
                  onBlur={(e) => setVillage(formatTitleCase(e.target.value))}
                  placeholder="e.g., Rustumbada"
                  className={INPUT_CLASS}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="cust-address" className={LABEL_CLASS}>
                Full Address
              </label>
              <input
                id="cust-address"
                type="text"
                autoCapitalize="words"
                value={address}
                onChange={(e) =>
                  setAddress(formatTitleCaseTyping(e.target.value))
                }
                onBlur={(e) => setAddress(formatTitleCase(e.target.value))}
                placeholder="Door no., street, landmark"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cust-property" className={LABEL_CLASS}>
                  Property Type
                </label>
                <select
                  id="cust-property"
                  value={propertyType}
                  onChange={(e) =>
                    setPropertyType(e.target.value as PropertyType)
                  }
                  className={INPUT_CLASS}
                >
                  {PROPERTY_TYPES.map((p) => (
                    <option
                      key={p}
                      value={p}
                      className="bg-white dark:bg-[#101A08]"
                    >
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cust-loan" className={LABEL_CLASS}>
                  Required Loan Amount (Lakhs)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-lime-700 dark:text-[#C6FF33]">
                    ₹
                  </span>
                  <input
                    id="cust-loan"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={loanLakhs}
                    onChange={(e) => setLoanLakhs(e.target.value)}
                    placeholder="e.g., 7.5"
                    className={`${INPUT_CLASS} pl-8 pr-10 font-mono tabular-nums placeholder:font-sans`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500 dark:text-[#A5B09A]">
                    L
                  </span>
                </div>
                <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-[#A5B09A]">
                  {previewRupees > 0
                    ? `${formatLakhs(previewRupees)} · ${formatINR(previewRupees)}`
                    : '5 = ₹5 L · 7.5 = ₹7.5 L · 25 = ₹25 L'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cust-status" className={LABEL_CLASS}>
                  Status
                </label>
                <select
                  id="cust-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CustomerStatus)}
                  className={INPUT_CLASS}
                >
                  {CUSTOMER_STATUSES.map((s) => (
                    <option
                      key={s}
                      value={s}
                      className="bg-white dark:bg-[#101A08]"
                    >
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cust-followup" className={LABEL_CLASS}>
                  Follow-up Date
                </label>
                <input
                  id="cust-followup"
                  type="date"
                  value={nextFollowUpDate}
                  onChange={(e) => setNextFollowUpDate(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cust-type" className={LABEL_CLASS}>
                  Customer Type
                </label>
                <select
                  id="cust-type"
                  value={customerType}
                  onChange={(e) =>
                    setCustomerType(e.target.value as CustomerType)
                  }
                  className={INPUT_CLASS}
                >
                  {CUSTOMER_TYPES.map((t) => (
                    <option
                      key={t}
                      value={t}
                      className="bg-white dark:bg-[#101A08]"
                    >
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="cust-source" className={LABEL_CLASS}>
                  Lead Source
                </label>
                <select
                  id="cust-source"
                  value={leadSource}
                  onChange={(e) => setLeadSource(e.target.value as LeadSource)}
                  className={INPUT_CLASS}
                >
                  {LEAD_SOURCES.map((s) => (
                    <option
                      key={s}
                      value={s}
                      className="bg-white dark:bg-[#101A08]"
                    >
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="cust-notes" className={LABEL_CLASS}>
                Notes
              </label>
              <textarea
                id="cust-notes"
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
                placeholder="Visit notes or remarks"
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
              {editingCustomer ? 'Save Changes' : 'Save Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
