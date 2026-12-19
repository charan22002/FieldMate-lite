import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Clock,
  Target,
  Users,
} from 'lucide-react';
import {
  Customer,
  MONTHLY_DISBURSEMENT_TARGET,
  RecoveryCustomerSummary,
  TabId,
  getAvatarMeta,
} from '../types';
import { AvatarImage } from './AvatarImage';
import {
  calculateEMI,
  formatINR,
  formatLakhs,
  lakhsToRupees,
} from '../utils/format';

interface HomeViewProps {
  userName: string;
  userAvatar?: string;
  customers: Customer[];
  recoverySummaries: RecoveryCustomerSummary[];
  onNavigate: (tab: TabId) => void;
}

export function HomeView({
  userName,
  userAvatar,
  customers,
  recoverySummaries,
  onNavigate,
}: HomeViewProps) {
  const [emiLoanLakhs, setEmiLoanLakhs] = useState('5');
  const [emiRate, setEmiRate] = useState('18');
  const [emiYears, setEmiYears] = useState('5');

  const stats = useMemo(() => {
    const totalCustomers = customers.length;
    const actualDisbursement = customers
      .filter((c) => c.status === 'Disbursed' || c.status === 'Sanctioned')
      .reduce((sum, c) => sum + (Number(c.requiredLoanAmount) || 0), 0);

    const totalEmiCollected = recoverySummaries.reduce(
      (sum, s) => sum + s.totalCollected,
      0
    );
    const pendingEmiCollections = recoverySummaries.reduce(
      (sum, s) => sum + s.cycleRemaining,
      0
    );
    const pendingAccountsCount = recoverySummaries.filter(
      (s) => s.status !== 'Collected'
    ).length;

    const progressPercent =
      MONTHLY_DISBURSEMENT_TARGET > 0
        ? Math.min(
            100,
            Math.round((actualDisbursement / MONTHLY_DISBURSEMENT_TARGET) * 100)
          )
        : 0;
    const remainingTarget = Math.max(
      0,
      MONTHLY_DISBURSEMENT_TARGET - actualDisbursement
    );

    return {
      totalCustomers,
      actualDisbursement,
      totalEmiCollected,
      pendingEmiCollections,
      pendingAccountsCount,
      progressPercent,
      remainingTarget,
    };
  }, [customers, recoverySummaries]);

  const emiPrincipalRupees = lakhsToRupees(emiLoanLakhs);
  const emiResult = useMemo(
    () => calculateEMI(emiPrincipalRupees, Number(emiRate), Number(emiYears)),
    [emiPrincipalRupees, emiRate, emiYears]
  );

  const currentDateLabel = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const displayName = userName.trim();
  const hasAvatar = Boolean(getAvatarMeta(userAvatar));

  return (
    <div className="space-y-6">
      {/* Large Dynamic Personal Greeting */}
      <section className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm sm:px-7 sm:py-7 dark:border-[#243115] dark:bg-[#101A08] dark:shadow-none">
        <div className="flex items-center gap-4">
          {hasAvatar && (
            <AvatarImage
              avatarId={userAvatar}
              className="h-16 w-16 rounded-2xl border-2 border-[#84CC16] bg-lime-50 p-1 shadow-md shadow-[#C6FF33]/15 sm:h-20 sm:w-20 dark:border-[#C6FF33] dark:bg-[#1A2610]"
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] lg:leading-tight dark:text-white">
              {displayName ? (
                <>
                  Hello,{' '}
                  <span className="text-[#3F6212] dark:text-[#C6FF33]">
                    {displayName}
                  </span>
                  !
                </>
              ) : (
                <>
                  Hello
                  <span className="text-[#3F6212] dark:text-[#C6FF33]">!</span>
                </>
              )}
            </h1>
            <p className="mt-1.5 text-sm font-medium text-slate-600 sm:text-base dark:text-[#A5B09A]">
              {currentDateLabel}
            </p>
          </div>
        </div>
      </section>

      {/* Primary Balance Card + Monthly Target */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Large Rounded Lime-Green Balance Card */}
        <div className="flex flex-col justify-between rounded-3xl bg-[#C6FF33] p-6 text-[#0A0F05] sm:p-7 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#1E2E08]">
                Total EMI Collected
              </p>
              <p className="mt-2 font-mono text-4xl font-bold tracking-tight tabular-nums text-[#000000] sm:text-5xl">
                {formatINR(stats.totalEmiCollected)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('recovery')}
              aria-label="Open Recovery"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0A0F05] text-[#C6FF33] transition-transform hover:scale-105"
            >
              <ArrowUpRight className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#0A0F05]/15 pt-4">
            <div>
              <p className="text-xs font-medium text-[#2A3F0B]">
                Pending EMI Collections
              </p>
              <p className="font-mono text-xl font-bold tabular-nums text-[#000000]">
                {formatINR(stats.pendingEmiCollections)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#2A3F0B]">
                Pending Accounts
              </p>
              <p className="font-mono text-xl font-bold tabular-nums text-[#000000]">
                {stats.pendingAccountsCount}
              </p>
            </div>
          </div>
        </div>

        {/* Monthly Disbursement Target */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7 lg:col-span-5 dark:border-[#2A381A] dark:bg-[#101A08] dark:shadow-none">
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-600 dark:text-[#A5B09A]">
                Monthly Disbursement Target
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-800 dark:bg-[#171F0D] dark:text-[#C6FF33]">
                <Target className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <p className="font-mono text-3xl font-bold tabular-nums text-slate-900 sm:text-4xl dark:text-white">
                {formatLakhs(stats.actualDisbursement)}
              </p>
              <p className="text-sm text-slate-500 dark:text-[#A5B09A]">
                / {formatLakhs(MONTHLY_DISBURSEMENT_TARGET)}
              </p>
            </div>
            <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-[#A5B09A]">
              Target: {formatINR(MONTHLY_DISBURSEMENT_TARGET)}
            </p>
          </div>

          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold">
              <span className="tabular-nums text-lime-800 dark:text-[#C6FF33]">
                {stats.progressPercent}% achieved
              </span>
              <span className="tabular-nums text-slate-500 dark:text-[#A5B09A]">
                {stats.remainingTarget > 0
                  ? `${formatLakhs(stats.remainingTarget)} left`
                  : 'Target achieved'}
              </span>
            </div>
            <div
              className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1C2910]"
              role="progressbar"
              aria-valuenow={stats.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Monthly disbursement target progress"
            >
              <div
                className="h-full rounded-full bg-[#65A30D] transition-all duration-300 dark:bg-[#C6FF33]"
                style={{ width: `${stats.progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core Summary Cards */}
      <section aria-label="Core dashboard metrics">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-lime-500 dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none dark:hover:border-[#C6FF33]/50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-lime-800 dark:bg-[#101A08] dark:text-[#C6FF33]">
              <Users className="h-5 w-5" />
            </span>
            <p className="mt-4 text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
              Total Customers
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl dark:text-white">
              {stats.totalCustomers}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-lime-500 dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none dark:hover:border-[#C6FF33]/50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-lime-800 dark:bg-[#101A08] dark:text-[#C6FF33]">
              <Target className="h-5 w-5" />
            </span>
            <p className="mt-4 text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
              Monthly Target
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-lime-800 sm:text-3xl dark:text-[#C6FF33]">
              {formatLakhs(MONTHLY_DISBURSEMENT_TARGET)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('recovery')}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-lime-500 dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none dark:hover:border-[#C6FF33]/50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-emerald-700 dark:bg-[#101A08] dark:text-[#C6FF33]">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <p className="mt-4 text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
              Total EMI Collected
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 sm:text-2xl dark:text-[#C6FF33]">
              {formatINR(stats.totalEmiCollected)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('recovery')}
            className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-colors hover:border-orange-400 dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none dark:hover:border-orange-400/50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-[#101A08] dark:text-orange-400">
              <Clock className="h-5 w-5" />
            </span>
            <p className="mt-4 text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
              Pending EMI Collections
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-orange-600 sm:text-2xl dark:text-orange-400">
              {formatINR(stats.pendingEmiCollections)}
            </p>
          </button>
        </div>
      </section>

      {/* EMI Calculator */}
      <section
        aria-label="EMI Calculator"
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-[#263318] dark:bg-[#171F0D] dark:shadow-none"
      >
        <div className="flex items-center gap-2.5">
          <Calculator className="h-5 w-5 text-lime-700 dark:text-[#C6FF33]" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            EMI Calculator
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="emi-amount"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#A5B09A]"
            >
              Loan Amount (Lakhs)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-lime-700 dark:text-[#C6FF33]">
                ₹
              </span>
              <input
                id="emi-amount"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={emiLoanLakhs}
                onChange={(e) => setEmiLoanLakhs(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-7 pr-7 font-mono text-[15px] tabular-nums text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-[#A5B09A]">
                L
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="emi-rate"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#A5B09A]"
            >
              Interest Rate (% p.a.)
            </label>
            <input
              id="emi-rate"
              type="number"
              inputMode="decimal"
              min={0}
              max={60}
              step={0.5}
              value={emiRate}
              onChange={(e) => setEmiRate(e.target.value)}
              className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-[15px] tabular-nums text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
            />
          </div>

          <div>
            <label
              htmlFor="emi-years"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#A5B09A]"
            >
              Tenure (Years)
            </label>
            <input
              id="emi-years"
              type="number"
              inputMode="decimal"
              min={0.5}
              max={30}
              step={1}
              value={emiYears}
              onChange={(e) => setEmiYears(e.target.value)}
              className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-[15px] tabular-nums text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
            />
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#2B3A1B] dark:bg-[#101A08]">
          {emiResult ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
                  Estimated Monthly EMI
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-lime-800 dark:text-[#C6FF33]">
                  {formatINR(emiResult.monthlyEmi)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
                  Total Interest
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatINR(emiResult.totalInterest)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-[#A5B09A]">
                  Total Repayment ({emiResult.totalMonths} EMIs)
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatINR(emiResult.totalRepayment)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-[#A5B09A]">
              Enter valid loan amount, interest rate, and tenure to calculate EMI.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
