import { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CUSTOMER_FILTERS,
  Customer,
  CustomerFilter,
  STATUS_SOFT_BG,
} from '../types';
import { formatINR, formatLakhs, getWhatsAppUrl } from '../utils/format';

interface CustomersViewProps {
  userName: string;
  customers: Customer[];
  onAddCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (customer: Customer) => void;
  onDownloadCustomerReport: (
    customer: Customer,
    displayId: string
  ) => Promise<void>;
}

function getCustomerDisplayId(c: Customer): string {
  if (c.customerCode) return c.customerCode;
  if (c.id.length <= 14) return c.id;
  const parts = c.id.split('-');
  return parts.length >= 2 ? `${parts[0]}-${parts[parts.length - 1]}` : c.id.slice(0, 12);
}

export function CustomersView({
  userName,
  customers,
  onAddCustomer,
  onEditCustomer,
  onDeleteCustomer,
  onDownloadCustomerReport,
}: CustomersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>('All');
  const [exportingId, setExportingId] = useState<string | null>(null);

  const handleDownloadClick = async (customer: Customer, displayId: string) => {
    if (exportingId) return;
    setExportingId(customer.id);
    try {
      await onDownloadCustomerReport(customer, displayId);
    } finally {
      setExportingId(null);
    }
  };

  const filterCounts = useMemo(
    () => ({
      All: customers.length,
      New: customers.filter((c) => c.status === 'New').length,
      Interested: customers.filter((c) => c.status === 'Interested').length,
      Closed: customers.filter((c) => c.status === 'Closed').length,
    }),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (filter !== 'All' && c.status !== filter) return false;
        if (!q) return true;
        const idText = getCustomerDisplayId(c).toLowerCase();
        const addressText = (c.address || '').toLowerCase();
        return (
          idText.includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.mobile.toLowerCase().includes(q) ||
          c.village.toLowerCase().includes(q) ||
          addressText.includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [customers, searchQuery, filter]);

  return (
    <div className="space-y-5">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Customers
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#A5B09A]">
            {customers.length} {customers.length === 1 ? 'customer' : 'customers'} saved locally
          </p>
        </div>
        <button
          type="button"
          onClick={onAddCustomer}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-[#C6FF33] px-5 text-sm font-bold text-[#0A0F05] transition-colors hover:bg-[#b8f028]"
        >
          <Plus className="h-4 w-4" />
          Add Customer
        </button>
      </section>

      {/* Search & Strictly 4 Filters */}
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
            placeholder="Search ID, name, mobile, address, or village"
            aria-label="Search customers"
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
          className="grid grid-cols-4 gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 md:w-auto dark:border-[#263318] dark:bg-[#101A08]"
          role="tablist"
          aria-label="Customer status filter"
        >
          {CUSTOMER_FILTERS.map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f)}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-[#C6FF33] text-[#0A0F05]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:text-white'
                }`}
              >
                <span>{f}</span>
                <span
                  className={`hidden font-mono text-xs tabular-nums sm:inline ${
                    active
                      ? 'text-[#24360A]'
                      : 'text-slate-400 dark:text-[#6E7A63]'
                  }`}
                >
                  {filterCounts[f]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {customers.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            No customers saved yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500 dark:text-[#A5B09A]">
            Add your first customer lead to manage details, address, and loan requirements.
          </p>
          <button
            type="button"
            onClick={onAddCustomer}
            className="mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#C6FF33] px-6 text-sm font-bold text-[#0A0F05] hover:bg-[#b8f028]"
          >
            <Plus className="h-4 w-4" />
            Add First Customer
          </button>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No customers match this search or filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilter('All');
            }}
            className="mt-3 min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filteredCustomers.map((customer) => {
            const displayId = getCustomerDisplayId(customer);
            const fullAddress = customer.address || customer.village;
            const trimmedUser = userName.trim();
            const waMessage = `Hello${
              trimmedUser ? `, this is ${trimmedUser}` : ''
            }. I am contacting you regarding your property loan application. Please let me know a convenient time to speak.`;
            const waUrl = getWhatsAppUrl(customer.mobile, waMessage);
            const isExporting = exportingId === customer.id;

            return (
              <article
                key={customer.id}
                className="flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-lime-800 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-[#C6FF33]">
                        {displayId}
                      </span>
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${STATUS_SOFT_BG[customer.status]}`}
                      >
                        {customer.status}
                      </span>
                    </div>
                    <h2 className="mt-2 truncate text-base font-bold text-slate-900 dark:text-white">
                      {customer.name}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <p className="font-mono text-sm tabular-nums text-slate-600 dark:text-[#A5B09A]">
                        {customer.mobile}
                      </p>
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open WhatsApp chat with ${customer.name}`}
                          title="Open WhatsApp chat"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-[#25D366]/40 dark:bg-[#25D366]/15 dark:text-[#4ADE80] dark:hover:bg-[#25D366]/25"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[11px] text-slate-500 dark:text-[#A5B09A]">
                      Loan Req.
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums text-lime-800 dark:text-[#C6FF33]">
                      {customer.requiredLoanAmount > 0
                        ? formatLakhs(customer.requiredLoanAmount)
                        : '—'}
                    </p>
                    {customer.requiredLoanAmount > 0 && (
                      <p className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-[#A5B09A]">
                        {formatINR(customer.requiredLoanAmount)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2 dark:border-[#263318]">
                  <div>
                    <p className="text-slate-400 dark:text-[#A5B09A]">
                      Full Address
                    </p>
                    <p className="mt-0.5 font-medium text-slate-800 dark:text-white">
                      {fullAddress}
                    </p>
                  </div>
                  <div className="flex justify-between gap-3 sm:justify-end">
                    <div>
                      <p className="text-slate-400 dark:text-[#A5B09A]">
                        Village
                      </p>
                      <p className="mt-0.5 font-medium text-slate-800 dark:text-white">
                        {customer.village}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400 dark:text-[#A5B09A]">
                        Property
                      </p>
                      <p className="mt-0.5 font-medium text-slate-800 dark:text-white">
                        {customer.propertyType}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-3.5 dark:border-[#263318]">
                  <div className="flex gap-2">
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
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomer(customer)}
                      aria-label={`Delete ${customer.name}`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadClick(customer, displayId)}
                    disabled={isExporting}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-lime-400/70 bg-lime-50 px-3 text-xs font-bold text-lime-900 transition-colors hover:bg-lime-100 disabled:cursor-wait disabled:opacity-60 dark:border-[#C6FF33]/35 dark:bg-[#101A08] dark:text-[#C6FF33] dark:hover:bg-[#1A280D]"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    {isExporting
                      ? 'Generating Report...'
                      : 'Download Customer Report'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
