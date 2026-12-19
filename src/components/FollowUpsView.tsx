import { useMemo, useState } from 'react';
import { Pencil, Phone } from 'lucide-react';
import {
  Customer,
  CustomerStatus,
  FOLLOW_UP_STATUSES,
  FOLLOW_UP_STATUS_DESC,
  FollowUpStatus,
  STATUS_SOFT_BG,
} from '../types';
import { formatDateDisplay, formatLakhs, getTodayISO } from '../utils/format';

type FollowUpFilterTab = 'Active' | FollowUpStatus | 'All';

interface FollowUpsViewProps {
  customers: Customer[];
  onEditCustomer: (customer: Customer) => void;
  onQuickUpdateCustomer: (
    customerId: string,
    patch: { nextFollowUpDate?: string; status?: CustomerStatus }
  ) => void;
}

export function FollowUpsView({
  customers,
  onEditCustomer,
  onQuickUpdateCustomer,
}: FollowUpsViewProps) {
  const [filter, setFilter] = useState<FollowUpFilterTab>('Active');
  const today = getTodayISO();

  // Strictly ONLY main Customers database records (never Recovery customers!)
  const categorized = useMemo(() => {
    const isCompleted = (c: Customer): boolean => {
      if (c.status === 'Closed') return true;
      // Sanctioned is completed unless another follow-up action is specifically scheduled
      if (c.status === 'Sanctioned' || c.status === 'Disbursed') {
        return !c.nextFollowUpDate || c.nextFollowUpDate < today;
      }
      return false;
    };

    const active = customers.filter((c) => !isCompleted(c));
    const completed = customers.filter((c) => isCompleted(c));

    return {
      active,
      completed,
      counts: {
        Active: active.length,
        All: customers.length,
        Application: customers.filter((c) => c.status === 'Application').length,
        Pending: customers.filter((c) => c.status === 'Pending').length,
        Sanctioned: customers.filter((c) => c.status === 'Sanctioned').length,
        'Top-up': customers.filter((c) => c.status === 'Top-up').length,
        Closed: customers.filter((c) => c.status === 'Closed').length,
      },
    };
  }, [customers, today]);

  const visibleCustomers = useMemo(() => {
    if (filter === 'Active') {
      return [...categorized.active].sort((a, b) => {
        if (!a.nextFollowUpDate && b.nextFollowUpDate) return 1;
        if (a.nextFollowUpDate && !b.nextFollowUpDate) return -1;
        return a.nextFollowUpDate.localeCompare(b.nextFollowUpDate);
      });
    }
    if (filter === 'All') {
      return [...customers].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
    }
    return customers
      .filter((c) => c.status === filter)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [customers, categorized.active, filter]);

  const renderCard = (customer: Customer) => {
    const isCompleted =
      customer.status === 'Closed' ||
      ((customer.status === 'Sanctioned' || customer.status === 'Disbursed') &&
        (!customer.nextFollowUpDate || customer.nextFollowUpDate < today));

    return (
      <article
        key={customer.id}
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
              {customer.name}
            </h3>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-[#A5B09A]">
              {customer.village} ·{' '}
              <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                {customer.mobile}
              </span>
            </p>
            {customer.requiredLoanAmount > 0 && (
              <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-lime-800 dark:text-[#C6FF33]">
                Loan: {formatLakhs(customer.requiredLoanAmount)}
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <span
              className={`inline-flex rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${STATUS_SOFT_BG[customer.status]}`}
            >
              {customer.status}
            </span>
            <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-[#A5B09A]">
              {customer.nextFollowUpDate
                ? formatDateDisplay(customer.nextFollowUpDate)
                : isCompleted
                  ? 'Completed'
                  : 'No date set'}
            </p>
          </div>
        </div>

        {/* Direct inline status & follow-up date controls */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3.5 sm:grid-cols-2 dark:border-[#263318]">
          <div>
            <label
              htmlFor={`fu-status-${customer.id}`}
              className="mb-1 block text-xs font-medium text-slate-500 dark:text-[#A5B09A]"
            >
              Status
            </label>
            <select
              id={`fu-status-${customer.id}`}
              value={
                FOLLOW_UP_STATUSES.includes(customer.status as FollowUpStatus)
                  ? customer.status
                  : ''
              }
              onChange={(e) => {
                if (e.target.value) {
                  onQuickUpdateCustomer(customer.id, {
                    status: e.target.value as CustomerStatus,
                  });
                }
              }}
              className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
            >
              {!FOLLOW_UP_STATUSES.includes(
                customer.status as FollowUpStatus
              ) && (
                <option value="" disabled className="bg-white dark:bg-[#101A08]">
                  {customer.status} (Select status)
                </option>
              )}
              {FOLLOW_UP_STATUSES.map((s) => (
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
            <label
              htmlFor={`fu-date-${customer.id}`}
              className="mb-1 block text-xs font-medium text-slate-500 dark:text-[#A5B09A]"
            >
              Follow-up Date
            </label>
            <input
              id={`fu-date-${customer.id}`}
              type="date"
              value={customer.nextFollowUpDate}
              onChange={(e) =>
                onQuickUpdateCustomer(customer.id, {
                  nextFollowUpDate: e.target.value,
                })
              }
              className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm tabular-nums text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
            />
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <a
            href={`tel:${customer.mobile}`}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C6FF33] px-3 text-sm font-bold text-[#0A0F05] hover:bg-[#b8f028]"
          >
            <Phone className="h-4 w-4" />
            Call
          </a>
          <button
            type="button"
            onClick={() => onEditCustomer(customer)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:hover:border-[#C6FF33]/50"
          >
            <Pencil className="h-4 w-4" />
            Edit Details
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <section>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Follow-ups
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-[#A5B09A]">
          Customers only · Sanctioned loans count as completed unless a new follow-up date is scheduled.
        </p>
      </section>

      {/* Filter Tabs */}
      <div
        className="flex gap-1.5 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Follow-up status filter"
      >
        {(
          ['Active', 'Application', 'Pending', 'Sanctioned', 'Top-up', 'Closed', 'All'] as const
        ).map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-[#C6FF33] text-[#0A0F05]'
                  : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-[#263318] dark:bg-[#101A08] dark:text-[#A5B09A] dark:hover:text-white'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  active
                    ? 'text-[#24360A]'
                    : 'text-slate-400 dark:text-[#6E7A63]'
                }`}
              >
                {categorized.counts[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quiet status guide when viewing a specific status */}
      {FOLLOW_UP_STATUSES.includes(filter as FollowUpStatus) && (
        <p className="text-xs font-medium text-slate-600 dark:text-[#A5B09A]">
          <strong className="text-slate-900 dark:text-white">{filter}:</strong>{' '}
          {FOLLOW_UP_STATUS_DESC[filter as FollowUpStatus]}
        </p>
      )}

      {customers.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            No customers yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500 dark:text-[#A5B09A]">
            Add leads in the Customers section to manage their follow-ups here.
          </p>
        </div>
      ) : visibleCustomers.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <p className="text-sm font-semibold text-slate-700 dark:text-[#A5B09A]">
            No customers found under &ldquo;{filter}&rdquo;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {visibleCustomers.map(renderCard)}
        </div>
      )}
    </div>
  );
}
