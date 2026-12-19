import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileSpreadsheet,
  History,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  COLLECTION_STATUS_STYLES,
  RecoveryCustomer,
  RecoveryCustomerSummary,
  RecoveryEntry,
  RecoveryFilter,
  RecoveryModification,
} from '../types';
import {
  formatDateDisplay,
  formatDateTimeIN,
  formatINR,
} from '../utils/format';

interface RecoveryViewProps {
  summaries: RecoveryCustomerSummary[];
  historyByCustomerId?: Record<string, RecoveryModification[]>;
  historyLoadingIds?: Record<string, boolean>;
  onExpandHistory?: (customerId: string) => void;
  onAddRecoveryCustomer: () => void;
  onEditRecoveryCustomer: (customer: RecoveryCustomer) => void;
  onDeleteRecoveryCustomer: (summary: RecoveryCustomerSummary) => void;
  onRecordPayment: (customerId?: string) => void;
  onEditPayment: (entry: RecoveryEntry) => void;
  onDeletePayment: (entry: RecoveryEntry) => void;
  onMarkCollected: (summary: RecoveryCustomerSummary) => void;
  onRevertToPending: (summary: RecoveryCustomerSummary) => void;
  onDownloadExcel: () => Promise<void>;
  onDownloadCustomerReport: (
    summary: RecoveryCustomerSummary
  ) => Promise<void>;
}

export function RecoveryView({
  summaries,
  historyByCustomerId,
  historyLoadingIds,
  onExpandHistory,
  onAddRecoveryCustomer,
  onEditRecoveryCustomer,
  onDeleteRecoveryCustomer,
  onRecordPayment,
  onEditPayment,
  onDeletePayment,
  onMarkCollected,
  onRevertToPending,
  onDownloadExcel,
  onDownloadCustomerReport,
}: RecoveryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<RecoveryFilter>('ALL');
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [exportingCardId, setExportingCardId] = useState<string | null>(null);

  const handleDownloadClick = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await onDownloadExcel();
    } finally {
      setIsExporting(false);
    }
  };

  const handleCardReportClick = async (summary: RecoveryCustomerSummary) => {
    if (exportingCardId) return;
    setExportingCardId(summary.customer.id);
    try {
      await onDownloadCustomerReport(summary);
    } finally {
      setExportingCardId(null);
    }
  };

  const counts = useMemo(() => {
    const pending = summaries.filter((s) => s.status !== 'Collected').length;
    const collected = summaries.filter((s) => s.status === 'Collected').length;
    const totalCyclePending = summaries.reduce(
      (sum, s) => sum + s.cycleRemaining,
      0
    );
    const totalCollectedAll = summaries.reduce(
      (sum, s) => sum + s.totalCollected,
      0
    );
    return {
      ALL: summaries.length,
      PENDING: pending,
      COLLECTED: collected,
      totalCyclePending,
      totalCollectedAll,
    };
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaries
      .filter((s) => {
        if (filter === 'PENDING' && s.status === 'Collected') return false;
        if (filter === 'COLLECTED' && s.status !== 'Collected') return false;
        if (!q) return true;
        return (
          s.displayId.toLowerCase().includes(q) ||
          s.customer.name.toLowerCase().includes(q) ||
          s.customer.mobile.toLowerCase().includes(q) ||
          s.displayAddress.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const order = { 'Not Collected': 0, Pending: 1, Collected: 2 };
        const byStatus = order[a.status] - order[b.status];
        if (byStatus !== 0) return byStatus;
        return a.customer.name.localeCompare(b.customer.name);
      });
  }, [summaries, searchQuery, filter]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const opening = !prev.includes(id);
      if (opening) {
        onExpandHistory?.(id);
      }
      return opening ? [...prev, id] : prev.filter((item) => item !== id);
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Recovery
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#A5B09A]">
            Independent EMI database · Scheduled monthly collections in ₹
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onRecordPayment()}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-[#C6FF33] px-5 text-sm font-bold text-[#0A0F05] hover:bg-[#b8f028] sm:flex-none"
          >
            <Plus className="h-4 w-4" />
            Record Collection
          </button>
          <button
            type="button"
            onClick={onAddRecoveryCustomer}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:flex-none dark:border-[#2F401E] dark:bg-[#171F0D] dark:text-white dark:hover:border-[#C6FF33]/50"
          >
            <UserPlus className="h-4 w-4 text-lime-700 dark:text-[#C6FF33]" />
            Add Recovery Customer
          </button>
          <button
            type="button"
            onClick={handleDownloadClick}
            disabled={isExporting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-lime-400 bg-lime-50 px-5 text-sm font-bold text-lime-900 transition-colors hover:bg-lime-100 disabled:cursor-wait disabled:opacity-60 sm:w-auto dark:border-[#C6FF33]/45 dark:bg-[#101A08] dark:text-[#C6FF33] dark:hover:bg-[#1A280D]"
          >
            <Download className="h-4 w-4" />
            {isExporting ? 'Generating DR Report...' : 'Download DR Report'}
          </button>
        </div>
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="rounded-3xl bg-[#C6FF33] p-4 text-[#0A0F05] sm:p-5">
          <p className="text-xs font-semibold text-[#223409]">
            Total EMI Collected
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#000000]">
            {formatINR(counts.totalCollectedAll)}
          </p>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <p className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
            Pending (Current EMI)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-orange-600 dark:text-orange-400">
            {formatINR(counts.totalCyclePending)}
          </p>
        </div>
        <div className="col-span-2 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-1 dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <p className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
            Recovery Accounts
          </p>
          <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
            <span className="text-orange-600 dark:text-orange-400">
              {counts.PENDING} Pending
            </span>
            <span className="mx-2 text-slate-300 dark:text-[#3A4D26]">·</span>
            <span className="text-emerald-700 dark:text-[#C6FF33]">
              {counts.COLLECTED} Collected
            </span>
          </p>
        </div>
      </section>

      {/* Search & 3 Required Recovery Filters (ALL / PENDING / COLLECTED) */}
      {summaries.length > 0 && (
        <section className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-[#A5B09A]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Customer ID, name, mobile, or address"
              aria-label="Search recovery customers"
              className="h-12 w-full rounded-2xl border border-slate-300 bg-white pl-11 pr-11 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:placeholder:text-[#6E7A63] dark:focus:border-[#C6FF33]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:bg-[#171F0D] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div
            className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 md:w-auto dark:border-[#263318] dark:bg-[#101A08]"
            role="tablist"
            aria-label="Recovery status filter"
          >
            {(['ALL', 'PENDING', 'COLLECTED'] as const).map((f) => {
              const active = filter === f;
              return (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f)}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-bold tracking-wide transition-all sm:text-sm ${
                    active
                      ? 'bg-[#C6FF33] text-[#0A0F05]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:text-white'
                  }`}
                >
                  <span>{f}</span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active
                        ? 'text-[#24360A]'
                        : 'text-slate-400 dark:text-[#6E7A63]'
                    }`}
                  >
                    {counts[f]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Accounts List */}
      {summaries.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <Wallet className="mx-auto h-9 w-9 text-lime-700 dark:text-[#C6FF33]" />
          <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            No recovery customers added yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-[#A5B09A]">
            Recovery is completely separate from Customers. Manually add recovery accounts with Monthly EMI Amount (₹), Total EMIs, and Next Due Date.
          </p>
          <button
            type="button"
            onClick={onAddRecoveryCustomer}
            className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#C6FF33] px-6 text-sm font-bold text-[#0A0F05] hover:bg-[#b8f028]"
          >
            <UserPlus className="h-4 w-4" />
            Add First Recovery Customer
          </button>
        </div>
      ) : filteredSummaries.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {filter === 'COLLECTED'
              ? 'No customers have completed the current scheduled EMI yet.'
              : filter === 'PENDING'
                ? 'All scheduled EMIs are fully collected!'
                : 'No recovery customers match your search.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSummaries.map((summary) => {
            const {
              customer,
              displayId,
              displayAddress,
              monthlyEmi,
              totalEmis,
              paidEmis,
              remainingEmis,
              cycleCollected,
              cycleRemaining,
              status,
              entries,
              reversedEntries = [],
            } = summary;
            const style = COLLECTION_STATUS_STYLES[status];
            const isExpanded = expandedIds.includes(customer.id);
            const isCollected = status === 'Collected';
            const localHistory = customer.modificationHistory ?? [];
            const cloudHistory = historyByCustomerId?.[customer.id];
            const modHistory = cloudHistory ?? localHistory;
            const isLoadingHistory = Boolean(historyLoadingIds?.[customer.id]);
            const cyclePct =
              monthlyEmi > 0
                ? Math.min(100, Math.round((cycleCollected / monthlyEmi) * 100))
                : status === 'Collected'
                  ? 100
                  : 0;

            return (
              <article
                key={customer.id}
                className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none"
              >
                <div className="p-4 sm:p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-lime-800 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-[#C6FF33]">
                          {displayId}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${style.bg}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${style.dot}`}
                            aria-hidden="true"
                          />
                          {status}
                        </span>
                        {customer.dueDate && (
                          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-[#A5B09A]">
                            Due: {formatDateDisplay(customer.dueDate)}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                        {customer.name}
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600 dark:text-[#A5B09A]">
                        <span>{displayAddress || '—'}</span>
                        <span className="mx-2 text-slate-300 dark:text-[#3A4D26]">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                          {customer.mobile || '—'}
                        </span>
                      </p>
                      {customer.lastModifiedAt && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-[#2B3A1B] dark:bg-[#101A08] dark:text-[#B6C2AA]">
                          <Clock className="h-3 w-3 shrink-0 text-lime-700 dark:text-[#C6FF33]" />
                          <span>
                            Modified · {formatDateTimeIN(customer.lastModifiedAt)}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!summary.isLegacyOrDeleted && (
                        <button
                          type="button"
                          onClick={() => onRecordPayment(customer.id)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-[#C6FF33] px-4 text-xs font-bold text-[#0A0F05] hover:bg-[#b8f028]"
                        >
                          <Plus className="h-4 w-4" />
                          Record Collection
                        </button>
                      )}
                      {customer.mobile && (
                        <a
                          href={`tel:${customer.mobile}`}
                          aria-label={`Call ${customer.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lime-800 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-[#C6FF33]"
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                      )}
                      {!summary.isLegacyOrDeleted && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditRecoveryCustomer(customer)}
                            aria-label={`Edit ${customer.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecoveryCustomer(summary)}
                            aria-label={`Delete ${customer.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* EMI Counters */}
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4 dark:border-[#263318] dark:bg-[#101A08]">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-[#A5B09A]">
                        Monthly EMI
                      </p>
                      <p className="mt-1 font-mono text-base font-bold tabular-nums text-lime-800 sm:text-lg dark:text-[#C6FF33]">
                        {formatINR(monthlyEmi)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-[#A5B09A]">
                        Total EMIs
                      </p>
                      <p className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 sm:text-lg dark:text-white">
                        {totalEmis}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-[#A5B09A]">
                        Paid EMIs
                      </p>
                      <p className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-700 sm:text-lg dark:text-[#C6FF33]">
                        {paidEmis}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-[#A5B09A]">
                        Remaining EMIs
                      </p>
                      <p
                        className={`mt-1 font-mono text-base font-bold tabular-nums sm:text-lg ${
                          remainingEmis > 0
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-emerald-700 dark:text-[#C6FF33]'
                        }`}
                      >
                        {remainingEmis}
                      </p>
                    </div>
                  </div>

                  {/* Current Scheduled EMI Status Progress */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="text-slate-600 dark:text-[#A5B09A]">
                      This EMI Paid:{' '}
                      <strong className="font-mono text-emerald-700 dark:text-[#C6FF33]">
                        {formatINR(cycleCollected)}
                      </strong>
                    </span>
                    <span className="text-slate-600 dark:text-[#A5B09A]">
                      Remaining Balance:{' '}
                      <strong
                        className={`font-mono ${
                          cycleRemaining > 0
                            ? status === 'Not Collected'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-orange-600 dark:text-orange-400'
                            : 'text-emerald-700 dark:text-[#C6FF33]'
                        }`}
                      >
                        {formatINR(cycleRemaining)}
                      </strong>
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-[#101A08]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                        style={{ width: `${cyclePct}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-white">
                      {cyclePct}%
                    </span>
                  </div>

                  {/* Edit Status Toggle (COLLECTED / PENDING) */}
                  {!summary.isLegacyOrDeleted && (
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#263318] dark:bg-[#101A08]">
                      <span className="text-xs font-semibold text-slate-600 dark:text-[#A5B09A]">
                        Edit Status
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isCollected) onMarkCollected(summary);
                          }}
                          aria-pressed={isCollected}
                          className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold tracking-wide transition-colors ${
                            isCollected
                              ? 'border-emerald-500 bg-emerald-100 text-emerald-900 dark:border-[#C6FF33] dark:bg-[#C6FF33] dark:text-[#0A0F05]'
                              : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-800 dark:border-[#2F401E] dark:bg-[#171F0D] dark:text-[#A5B09A] dark:hover:border-[#C6FF33]/60 dark:hover:text-[#C6FF33]'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          COLLECTED
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isCollected || cycleCollected > 0) {
                              onRevertToPending(summary);
                            }
                          }}
                          aria-pressed={!isCollected}
                          disabled={!isCollected && cycleCollected <= 0}
                          className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold tracking-wide transition-colors disabled:cursor-default ${
                            !isCollected
                              ? 'border-orange-500 bg-orange-100 text-orange-900 dark:border-orange-400 dark:bg-orange-500/20 dark:text-orange-300'
                              : 'border-slate-300 bg-white text-slate-600 hover:border-orange-400 hover:text-orange-800 dark:border-[#2F401E] dark:bg-[#171F0D] dark:text-[#A5B09A] dark:hover:border-orange-400/60 dark:hover:text-orange-300'
                          }`}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          PENDING
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Actions: Individual Report & Payment History Toggle */}
                  <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => toggleExpand(customer.id)}
                      aria-expanded={isExpanded}
                      className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#263318] dark:bg-[#101A08] dark:text-[#DDE4D6] dark:hover:border-[#C6FF33]/40"
                    >
                      <span>
                        Payment History ({entries.length}
                        {reversedEntries.length > 0
                          ? ` · ${reversedEntries.length} reversed`
                          : ''}
                        )
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-lime-700 dark:text-[#C6FF33]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400 dark:text-[#A5B09A]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCardReportClick(summary)}
                      disabled={exportingCardId === customer.id}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-lime-400/70 bg-lime-50 px-4 text-xs font-bold text-lime-900 transition-colors hover:bg-lime-100 disabled:cursor-wait disabled:opacity-60 dark:border-[#C6FF33]/35 dark:bg-[#101A08] dark:text-[#C6FF33] dark:hover:bg-[#1A280D]"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      {exportingCardId === customer.id
                        ? 'Generating Report...'
                        : 'Download Customer Report'}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="space-y-4 border-t border-slate-200 bg-slate-50 px-4 py-4 sm:px-6 dark:border-[#263318] dark:bg-[#101A08]">
                    <div>
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A5B09A]">
                        Active Collections
                      </p>
                      {entries.length === 0 ? (
                        <p className="py-2 text-xs text-slate-500 dark:text-[#A5B09A]">
                          No active EMI payments recorded yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-200 dark:divide-[#222F13]">
                          {entries.map((entry) => (
                            <li
                              key={entry.id}
                              className="flex items-center justify-between gap-3 py-3"
                            >
                              <div className="min-w-0 flex-1 text-xs sm:text-sm">
                                <p className="font-semibold tabular-nums text-slate-900 dark:text-white">
                                  {formatDateDisplay(entry.collectionDate)} ·{' '}
                                  <span className="text-lime-800 dark:text-[#C6FF33]">
                                    {entry.paymentMode}
                                  </span>
                                </p>
                                {entry.originalCollectionDate &&
                                  entry.originalCollectionDate !==
                                    entry.collectionDate && (
                                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E9B81]">
                                      Original date:{' '}
                                      {formatDateDisplay(
                                        entry.originalCollectionDate
                                      )}
                                    </p>
                                  )}
                                {(entry.receiptRef || entry.notes) && (
                                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-[#A5B09A]">
                                    {entry.receiptRef
                                      ? `Ref: ${entry.receiptRef}`
                                      : ''}
                                    {entry.receiptRef && entry.notes
                                      ? ' · '
                                      : ''}
                                    {entry.notes}
                                  </p>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-[#C6FF33]">
                                  {formatINR(entry.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onEditPayment(entry)}
                                  aria-label="Edit payment"
                                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#171F0D] dark:text-white"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeletePayment(entry)}
                                  aria-label="Delete payment"
                                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {reversedEntries.length > 0 && (
                      <div className="border-t border-slate-200 pt-3 dark:border-[#222F13]">
                        <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400">
                          Reversed Collections (Preserved for Audit)
                        </p>
                        <ul className="divide-y divide-slate-200 dark:divide-[#222F13]">
                          {reversedEntries.map((entry) => (
                            <li
                              key={entry.id}
                              className="flex items-center justify-between gap-3 py-2.5 opacity-80"
                            >
                              <div className="min-w-0 flex-1 text-xs">
                                <p className="font-semibold text-slate-600 line-through dark:text-[#8E9B81]">
                                  {formatDateDisplay(
                                    entry.originalCollectionDate ||
                                      entry.collectionDate
                                  )}{' '}
                                  · {entry.paymentMode}
                                </p>
                                <p className="mt-0.5 text-[11px] text-orange-700 dark:text-orange-300">
                                  Reversed
                                  {entry.reversedAt
                                    ? ` · ${formatDateTimeIN(entry.reversedAt)}`
                                    : ''}
                                  {' · '}Original date preserved
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-slate-500 line-through dark:text-[#8E9B81]">
                                {formatINR(entry.amount)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {(isLoadingHistory || modHistory.length > 0) && (
                      <div className="border-t border-slate-200 pt-3 dark:border-[#222F13]">
                        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A5B09A]">
                          <History className="h-3.5 w-3.5 text-lime-700 dark:text-[#C6FF33]" />
                          Modification History
                        </p>
                        {isLoadingHistory ? (
                          <p className="text-xs text-slate-500 dark:text-[#A5B09A]">
                            Loading history...
                          </p>
                        ) : (
                          <ul className="space-y-2">
                            {modHistory.map((item) => (
                              <li
                                key={item.id}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-[#263318] dark:bg-[#171F0D]"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {item.action}
                                  </span>
                                  <span className="text-[11px] text-slate-500 dark:text-[#A5B09A]">
                                    {formatDateTimeIN(item.timestamp)}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-slate-600 dark:text-[#C6D1BC]">
                                  {item.summary}
                                </p>
                                {item.originalCollectionDate && (
                                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E9B81]">
                                    Original collection date:{' '}
                                    {formatDateDisplay(
                                      item.originalCollectionDate
                                    )}
                                  </p>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
