import {
  BackupData,
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  Customer,
  LEAD_SOURCES,
  PAYMENT_MODES,
  PROPERTY_TYPES,
  RecoveryCustomer,
  RecoveryEntry,
  ThemeMode,
  UserProfile,
  sanitizeAvatar,
} from '../types';
import { getTodayISO } from './format';

const CUSTOMERS_KEY = 'fieldmate_lite_customers_v1';
const RECOVERY_CUSTOMERS_KEY = 'fieldmate_lite_recovery_customers_v1';
const RECOVERIES_KEY = 'fieldmate_lite_recoveries_v1';
const PROFILE_KEY = 'fieldmate_lite_user_profile_v1';
const THEME_KEY = 'fieldmate_lite_theme_v1';

export function loadUserProfile(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const p = parsed as Record<string, unknown>;
    if (typeof p.name === 'string' && p.name.trim().length > 0) {
      const avatar = sanitizeAvatar(p.avatar);
      return {
        name: p.name.trim(),
        ...(avatar ? { avatar } : {}),
        updatedAt:
          typeof p.updatedAt === 'string'
            ? p.updatedAt
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveUserProfile(
  name: string,
  avatar?: string
): UserProfile | null {
  const clean = name.trim();
  if (!clean) return null;
  const resolvedAvatar =
    avatar === undefined
      ? sanitizeAvatar(loadUserProfile()?.avatar)
      : sanitizeAvatar(avatar);
  const profile: UserProfile = {
    name: clean,
    ...(resolvedAvatar ? { avatar: resolvedAvatar } : {}),
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    return profile;
  } catch {
    return null;
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

function isValidCustomer(item: unknown): item is Customer {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.length > 0 &&
    typeof c.name === 'string' &&
    typeof c.mobile === 'string' &&
    typeof c.village === 'string'
  );
}

function normalizeCustomer(c: Customer): Customer {
  const village = c.village.trim();
  const address =
    typeof c.address === 'string' && c.address.trim()
      ? c.address.trim()
      : village;

  return {
    id: c.id,
    customerCode:
      typeof c.customerCode === 'string' && c.customerCode.trim()
        ? c.customerCode.trim()
        : undefined,
    name: c.name.trim(),
    mobile: c.mobile.trim(),
    address,
    village,
    customerType: CUSTOMER_TYPES.includes(c.customerType)
      ? c.customerType
      : 'Other',
    propertyType: PROPERTY_TYPES.includes(c.propertyType)
      ? c.propertyType
      : 'Residential',
    requiredLoanAmount:
      Number.isFinite(Number(c.requiredLoanAmount)) &&
      Number(c.requiredLoanAmount) >= 0
        ? Math.round(Number(c.requiredLoanAmount))
        : 0,
    leadSource: LEAD_SOURCES.includes(c.leadSource)
      ? c.leadSource
      : 'Direct Visit',
    status: CUSTOMER_STATUSES.includes(c.status) ? c.status : 'New',
    nextFollowUpDate:
      typeof c.nextFollowUpDate === 'string' ? c.nextFollowUpDate : '',
    notes: typeof c.notes === 'string' ? c.notes : '',
    createdAt:
      typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
    updatedAt:
      typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
  };
}

function isValidRecoveryCustomer(item: unknown): item is RecoveryCustomer {
  if (!item || typeof item !== 'object') return false;
  const rc = item as Record<string, unknown>;
  return (
    typeof rc.id === 'string' && rc.id.length > 0 && typeof rc.name === 'string'
  );
}

function normalizeModificationHistory(
  raw: unknown
): RecoveryCustomer['modificationHistory'] {
  if (!Array.isArray(raw)) return undefined;
  const validActions = new Set([
    'Status Changed',
    'Payment Recorded',
    'Payment Reversed',
    'Payment Edited',
    'Account Edited',
  ]);
  const items = raw
    .filter((item): item is Record<string, unknown> => {
      return (
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).id === 'string' &&
        typeof (item as Record<string, unknown>).timestamp === 'string' &&
        typeof (item as Record<string, unknown>).summary === 'string'
      );
    })
    .map((m) => ({
      id: m.id as string,
      timestamp: m.timestamp as string,
      action: validActions.has(m.action as string)
        ? (m.action as NonNullable<RecoveryCustomer['modificationHistory']>[number]['action'])
        : 'Account Edited',
      summary: (m.summary as string).slice(0, 300),
      fromStatus: typeof m.fromStatus === 'string' ? m.fromStatus : undefined,
      toStatus: typeof m.toStatus === 'string' ? m.toStatus : undefined,
      amount:
        typeof m.amount === 'number' && Number.isFinite(m.amount)
          ? Math.round(m.amount)
          : undefined,
      originalCollectionDate:
        typeof m.originalCollectionDate === 'string'
          ? m.originalCollectionDate
          : undefined,
    }));
  return items.length > 0 ? items : undefined;
}

function normalizeRecoveryCustomer(rc: RecoveryCustomer): RecoveryCustomer {
  const expectedAmount =
    Number.isFinite(Number(rc.expectedAmount)) && Number(rc.expectedAmount) >= 0
      ? Math.round(Number(rc.expectedAmount))
      : 0;
  const rawMonthlyEmi = Number(rc.monthlyEmi);
  const rawTotalEmis = Number(rc.totalEmis);
  const village = typeof rc.village === 'string' ? rc.village.trim() : '';
  const address =
    typeof rc.address === 'string' && rc.address.trim()
      ? rc.address.trim()
      : village;

  return {
    id: rc.id,
    customerCode:
      typeof rc.customerCode === 'string' && rc.customerCode.trim()
        ? rc.customerCode.trim()
        : undefined,
    name: rc.name.trim(),
    mobile: typeof rc.mobile === 'string' ? rc.mobile.trim() : '',
    village: village || address,
    address,
    monthlyEmi:
      Number.isFinite(rawMonthlyEmi) && rawMonthlyEmi > 0
        ? Math.round(rawMonthlyEmi)
        : expectedAmount,
    totalEmis:
      Number.isFinite(rawTotalEmis) && rawTotalEmis >= 1
        ? Math.round(rawTotalEmis)
        : 1,
    expectedAmount,
    dueDate: typeof rc.dueDate === 'string' ? rc.dueDate : '',
    notes: typeof rc.notes === 'string' ? rc.notes : '',
    lastModifiedAt:
      typeof rc.lastModifiedAt === 'string' && rc.lastModifiedAt.trim()
        ? rc.lastModifiedAt
        : undefined,
    lastModifiedSummary:
      typeof rc.lastModifiedSummary === 'string' && rc.lastModifiedSummary.trim()
        ? rc.lastModifiedSummary
        : undefined,
    modificationHistory: normalizeModificationHistory(rc.modificationHistory),
    createdAt:
      typeof rc.createdAt === 'string' ? rc.createdAt : new Date().toISOString(),
    updatedAt:
      typeof rc.updatedAt === 'string' ? rc.updatedAt : new Date().toISOString(),
  };
}

function isValidRecovery(item: unknown): item is RecoveryEntry {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    typeof r.customerId === 'string' &&
    Number.isFinite(Number(r.amount)) &&
    Number(r.amount) > 0 &&
    typeof r.collectionDate === 'string'
  );
}

function normalizeRecovery(r: RecoveryEntry): RecoveryEntry {
  return {
    id: r.id,
    customerId: r.customerId,
    customerNameSnapshot:
      typeof r.customerNameSnapshot === 'string' && r.customerNameSnapshot.trim()
        ? r.customerNameSnapshot.trim()
        : 'Unknown Customer',
    mobileSnapshot: typeof r.mobileSnapshot === 'string' ? r.mobileSnapshot : '',
    villageSnapshot:
      typeof r.villageSnapshot === 'string' ? r.villageSnapshot : '',
    amount: Math.round(Number(r.amount)),
    collectionDate: r.collectionDate,
    originalCollectionDate:
      typeof r.originalCollectionDate === 'string' && r.originalCollectionDate
        ? r.originalCollectionDate
        : undefined,
    paymentMode: PAYMENT_MODES.includes(r.paymentMode) ? r.paymentMode : 'Cash',
    receiptRef: typeof r.receiptRef === 'string' ? r.receiptRef : '',
    notes: typeof r.notes === 'string' ? r.notes : '',
    reversed: Boolean(r.reversed),
    reversedAt:
      typeof r.reversedAt === 'string' && r.reversedAt.trim()
        ? r.reversedAt
        : undefined,
    createdAt:
      typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    updatedAt:
      typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
  };
}

export function loadCustomers(): Customer[] {
  try {
    const raw = window.localStorage.getItem(CUSTOMERS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCustomer).map(normalizeCustomer);
  } catch {
    return [];
  }
}

export function saveCustomers(customers: Customer[]): boolean {
  try {
    window.localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
    return true;
  } catch {
    return false;
  }
}

export function loadRecoveries(): RecoveryEntry[] {
  try {
    const raw = window.localStorage.getItem(RECOVERIES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecovery).map(normalizeRecovery);
  } catch {
    return [];
  }
}

export function saveRecoveries(recoveries: RecoveryEntry[]): boolean {
  try {
    window.localStorage.setItem(RECOVERIES_KEY, JSON.stringify(recoveries));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads ONLY the independent recovery customer database.
 * NEVER imports from the main Customers database!
 * Only preserves legacy recovery history entries on initial migration if the
 * recovery customer key did not yet exist.
 */
export function loadRecoveryCustomers(
  existingRecoveries: RecoveryEntry[]
): RecoveryCustomer[] {
  let loaded: RecoveryCustomer[] = [];
  let hasStoredKey = false;
  try {
    const raw = window.localStorage.getItem(RECOVERY_CUSTOMERS_KEY);
    if (raw !== null) {
      hasStoredKey = true;
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        loaded = parsed
          .filter(isValidRecoveryCustomer)
          .map(normalizeRecoveryCustomer);
      }
    }
  } catch {
    loaded = [];
  }

  if (!hasStoredKey && existingRecoveries.length > 0) {
    const byCustomer = new Map<
      string,
      {
        name: string;
        mobile: string;
        village: string;
        totalAmount: number;
        latestDate: string;
        createdAt: string;
      }
    >();

    for (const r of existingRecoveries) {
      const existing = byCustomer.get(r.customerId);
      if (existing) {
        existing.totalAmount += r.amount;
        if (r.collectionDate > existing.latestDate) {
          existing.latestDate = r.collectionDate;
        }
      } else {
        byCustomer.set(r.customerId, {
          name: r.customerNameSnapshot,
          mobile: r.mobileSnapshot,
          village: r.villageSnapshot,
          totalAmount: r.amount,
          latestDate: r.collectionDate,
          createdAt: r.createdAt,
        });
      }
    }

    const migrated: RecoveryCustomer[] = [];
    for (const [id, info] of byCustomer.entries()) {
      migrated.push({
        id,
        name: info.name,
        mobile: info.mobile,
        village: info.village,
        address: info.village,
        monthlyEmi: Math.round(info.totalAmount),
        totalEmis: 1,
        expectedAmount: Math.round(info.totalAmount),
        dueDate: info.latestDate,
        notes: 'Migrated from existing recovery history',
        createdAt: info.createdAt,
        updatedAt: new Date().toISOString(),
      });
    }

    if (migrated.length > 0) {
      saveRecoveryCustomers(migrated);
      return migrated;
    }
  }

  return loaded;
}

export function saveRecoveryCustomers(
  recoveryCustomers: RecoveryCustomer[]
): boolean {
  try {
    window.localStorage.setItem(
      RECOVERY_CUSTOMERS_KEY,
      JSON.stringify(recoveryCustomers)
    );
    return true;
  } catch {
    return false;
  }
}

const DRIVE_META_KEY = 'fieldmate_lite_drive_backup_meta_v1';

export interface DriveBackupMeta {
  timestamp: string;
  fileName: string;
  accountEmail: string;
}

export function loadDriveBackupMeta(): DriveBackupMeta | null {
  try {
    const raw = window.localStorage.getItem(DRIVE_META_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const m = parsed as Record<string, unknown>;
    if (typeof m.timestamp !== 'string' || typeof m.fileName !== 'string') {
      return null;
    }
    return {
      timestamp: m.timestamp,
      fileName: m.fileName,
      accountEmail: typeof m.accountEmail === 'string' ? m.accountEmail : '',
    };
  } catch {
    return null;
  }
}

export function saveDriveBackupMeta(meta: DriveBackupMeta): void {
  try {
    window.localStorage.setItem(DRIVE_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function buildBackupPayload(
  customers: Customer[],
  recoveryCustomers: RecoveryCustomer[],
  recoveries: RecoveryEntry[],
  userProfile?: UserProfile | null,
  theme?: ThemeMode
): BackupData {
  return {
    app: 'FieldMate Lite',
    version: 3,
    exportedAt: new Date().toISOString(),
    customers,
    recoveryCustomers,
    recoveries,
    userProfile: userProfile ?? null,
    settings: theme ? { theme } : undefined,
  };
}

export function exportFullBackupJSON(
  customers: Customer[],
  recoveryCustomers: RecoveryCustomer[],
  recoveries: RecoveryEntry[],
  userProfile?: UserProfile | null,
  theme?: ThemeMode
): void {
  const payload = buildBackupPayload(
    customers,
    recoveryCustomers,
    recoveries,
    userProfile,
    theme
  );
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fieldmate-backup-${getTodayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJSON(raw: string): {
  customers: Customer[];
  recoveryCustomers: RecoveryCustomer[];
  recoveries: RecoveryEntry[];
  userProfile: UserProfile | null;
  theme: ThemeMode | null;
} | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const data = parsed as Record<string, unknown>;
    if (!Array.isArray(data.customers) || !Array.isArray(data.recoveries)) {
      return null;
    }

    const customers = data.customers
      .filter(isValidCustomer)
      .map(normalizeCustomer);
    const recoveries = data.recoveries
      .filter(isValidRecovery)
      .map(normalizeRecovery);

    let recoveryCustomers: RecoveryCustomer[] = [];
    if (Array.isArray(data.recoveryCustomers)) {
      recoveryCustomers = data.recoveryCustomers
        .filter(isValidRecoveryCustomer)
        .map(normalizeRecoveryCustomer);
    }

    let userProfile: UserProfile | null = null;
    if (data.userProfile && typeof data.userProfile === 'object') {
      const p = data.userProfile as Record<string, unknown>;
      if (typeof p.name === 'string' && p.name.trim()) {
        const avatar = sanitizeAvatar(p.avatar);
        userProfile = {
          name: p.name.trim(),
          ...(avatar ? { avatar } : {}),
          updatedAt:
            typeof p.updatedAt === 'string'
              ? p.updatedAt
              : new Date().toISOString(),
        };
      }
    }

    let theme: ThemeMode | null = null;
    if (data.settings && typeof data.settings === 'object') {
      const s = data.settings as Record<string, unknown>;
      if (s.theme === 'dark' || s.theme === 'light') {
        theme = s.theme;
      }
    }

    return { customers, recoveryCustomers, recoveries, userProfile, theme };
  } catch {
    return null;
  }
}

