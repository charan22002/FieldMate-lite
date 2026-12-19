export type TabId = 'home' | 'customers' | 'recovery' | 'followups';

export type ThemeMode = 'dark' | 'light';

export interface MonsterAvatarOption {
  id: ProfileAvatar;
  label: string;
  src: string;
}

export const ALLOWED_AVATARS = [
  'monster_1',
  'monster_2',
  'monster_3',
  'monster_4',
  'monster_5',
  'monster_6',
  'monster_7',
  'monster_8',
  'monster_9',
] as const;

export type ProfileAvatar = (typeof ALLOWED_AVATARS)[number];

export const MONSTER_AVATARS: readonly MonsterAvatarOption[] = [
  { id: 'monster_1', label: 'Teal Horned', src: '/assets/avatars/monster_1_teal_horned.png' },
  { id: 'monster_2', label: 'Blue Spotted', src: '/assets/avatars/monster_2_blue_spotted.png' },
  { id: 'monster_3', label: 'Orange Wild', src: '/assets/avatars/monster_3_orange_wild.png' },
  { id: 'monster_4', label: 'Green Horned', src: '/assets/avatars/monster_4_green_horned.png' },
  { id: 'monster_5', label: 'Yellow Sunny', src: '/assets/avatars/monster_5_yellow_egg.png' },
  { id: 'monster_6', label: 'Green Fluffy', src: '/assets/avatars/monster_6_green_fluffy.png' },
  { id: 'monster_7', label: 'Yellow Cyclops', src: '/assets/avatars/monster_7_yellow_cyclops.png' },
  { id: 'monster_8', label: 'Berry Furry', src: '/assets/avatars/monster_8_magenta_furry.png' },
  { id: 'monster_9', label: 'Mint Horned', src: '/assets/avatars/monster_9_mint_horned.png' },
];

export function sanitizeAvatar(value: unknown): string {
  if (typeof value !== 'string') return '';
  return (ALLOWED_AVATARS as readonly string[]).includes(value) ? value : '';
}

export function getAvatarMeta(id?: string): MonsterAvatarOption | null {
  if (!id) return null;
  return MONSTER_AVATARS.find((item) => item.id === id) ?? null;
}

export interface UserProfile {
  name: string;
  avatar?: string;
  updatedAt: string;
}

export type CustomerType =
  | 'Business Owner'
  | 'Self-employed'
  | 'Salaried'
  | 'Other';

export type PropertyType = 'Residential' | 'Commercial';

export type LeadSource = 'Direct Visit' | 'Referral' | 'Other';

export type CustomerStatus =
  | 'New'
  | 'Interested'
  | 'Follow-up'
  | 'Application'
  | 'Pending'
  | 'Sanctioned'
  | 'Top-up'
  | 'Disbursed'
  | 'Closed';

export type FollowUpStatus =
  | 'Application'
  | 'Pending'
  | 'Sanctioned'
  | 'Top-up'
  | 'Closed';

export type CustomerFilter = 'All' | 'New' | 'Interested' | 'Closed';

export type RecoveryFilter = 'ALL' | 'PENDING' | 'COLLECTED';

export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Other';

export type CollectionStatus = 'Collected' | 'Pending' | 'Not Collected';

export interface Customer {
  id: string;
  customerCode?: string; // optional manual/friendly Customer ID
  name: string;
  mobile: string;
  address?: string; // full address
  village: string;
  customerType: CustomerType;
  propertyType: PropertyType;
  requiredLoanAmount: number; // stored internally in exact INR (rupees)
  leadSource: LeadSource;
  status: CustomerStatus;
  nextFollowUpDate: string; // YYYY-MM-DD or ''
  notes: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export type RecoveryModificationAction =
  | 'Status Changed'
  | 'Payment Recorded'
  | 'Payment Reversed'
  | 'Payment Edited'
  | 'Account Edited';

export interface RecoveryModification {
  id: string;
  timestamp: string; // ISO string
  action: RecoveryModificationAction;
  summary: string;
  fromStatus?: string;
  toStatus?: string;
  amount?: number;
  originalCollectionDate?: string;
}

export interface RecoveryCustomer {
  id: string;
  customerCode?: string; // optional manual/friendly Customer ID
  name: string;
  mobile: string;
  village: string; // kept for backward compatibility
  address?: string; // full address
  monthlyEmi?: number; // exact INR
  totalEmis?: number; // total scheduled instalments
  expectedAmount: number; // exact INR
  dueDate: string; // next due date (YYYY-MM-DD or '')
  notes: string;
  lastModifiedAt?: string; // ISO timestamp of latest edit/status/payment change
  lastModifiedSummary?: string; // short description of latest change
  modificationHistory?: RecoveryModification[]; // local audit timeline (Firestore uses subcollection)
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface RecoveryEntry {
  id: string;
  customerId: string;
  customerNameSnapshot: string;
  mobileSnapshot: string;
  villageSnapshot: string;
  amount: number; // exact INR
  collectionDate: string; // YYYY-MM-DD
  originalCollectionDate?: string; // preserved even when reversed or date-edited
  paymentMode: PaymentMode;
  receiptRef: string;
  notes: string;
  reversed?: boolean; // true when reversed via Collected -> Pending
  reversedAt?: string; // ISO string when reversed
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface RecoveryCustomerSummary {
  customer: RecoveryCustomer;
  displayId: string;
  displayAddress: string;
  monthlyEmi: number; // exact INR
  totalEmis: number;
  paidEmis: number;
  remainingEmis: number;
  totalCollected: number; // cumulative across active (non-reversed) payments (INR)
  totalRemaining: number; // remaining across entire schedule (INR)
  cycleCollected: number; // paid toward current scheduled EMI cycle (INR)
  cycleRemaining: number; // remaining for current scheduled EMI cycle (INR)
  status: CollectionStatus; // current scheduled EMI status
  lastCollectionDate: string;
  lastPaymentMode: PaymentMode | '';
  entries: RecoveryEntry[]; // active (non-reversed) payments only
  reversedEntries?: RecoveryEntry[]; // reversed historical entries kept for audit
  isLegacyOrDeleted?: boolean;
}

export interface BackupSettings {
  theme: ThemeMode;
}

export interface BackupData {
  app: 'FieldMate Lite';
  version: 2 | 3;
  exportedAt: string;
  customers: Customer[];
  recoveryCustomers: RecoveryCustomer[];
  recoveries: RecoveryEntry[];
  userProfile?: UserProfile | null;
  settings?: BackupSettings;
}

export const MONTHLY_DISBURSEMENT_TARGET = 2500000; // ₹25,00,000 (₹25 L)

export const CUSTOMER_TYPES: CustomerType[] = [
  'Business Owner',
  'Self-employed',
  'Salaried',
  'Other',
];

export const PROPERTY_TYPES: PropertyType[] = ['Residential', 'Commercial'];

export const LEAD_SOURCES: LeadSource[] = ['Direct Visit', 'Referral', 'Other'];

export const CUSTOMER_STATUSES: CustomerStatus[] = [
  'New',
  'Interested',
  'Follow-up',
  'Application',
  'Pending',
  'Sanctioned',
  'Top-up',
  'Disbursed',
  'Closed',
];

export const FOLLOW_UP_STATUSES: FollowUpStatus[] = [
  'Application',
  'Pending',
  'Sanctioned',
  'Top-up',
  'Closed',
];

export const FOLLOW_UP_STATUS_DESC: Record<FollowUpStatus, string> = {
  Application: 'Loan application submitted / in process',
  Pending: 'Awaiting action or documents',
  Sanctioned: 'Loan approved and completed',
  'Top-up': 'Existing customer interested in additional loan',
  Closed: 'Case closed',
};

export const CUSTOMER_FILTERS: CustomerFilter[] = [
  'All',
  'New',
  'Interested',
  'Closed',
];

export const PAYMENT_MODES: PaymentMode[] = [
  'Cash',
  'UPI',
  'Bank Transfer',
  'Other',
];

export const STATUS_SOFT_BG: Record<CustomerStatus, string> = {
  New: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30',
  Interested:
    'bg-lime-100 text-lime-900 border-lime-300 dark:bg-[#C6FF33]/15 dark:text-[#C6FF33] dark:border-[#C6FF33]/35',
  'Follow-up':
    'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-400/35',
  Application:
    'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30',
  Pending:
    'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-400/35',
  Sanctioned:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-[#C6FF33]/20 dark:text-[#C6FF33] dark:border-[#C6FF33]/40',
  'Top-up':
    'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/35',
  Disbursed:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-[#C6FF33]/20 dark:text-[#C6FF33] dark:border-[#C6FF33]/40',
  Closed:
    'bg-slate-200 text-slate-700 border-slate-300 dark:bg-[#263318] dark:text-[#A5B09A] dark:border-[#344622]',
};

export const COLLECTION_STATUS_STYLES: Record<
  CollectionStatus,
  { text: string; bg: string; dot: string; bar: string }
> = {
  Collected: {
    text: 'text-emerald-700 dark:text-[#C6FF33]',
    bg: 'bg-emerald-100 border-emerald-300 text-emerald-800 dark:bg-[#C6FF33]/15 dark:border-[#C6FF33]/35 dark:text-[#C6FF33]',
    dot: 'bg-emerald-600 dark:bg-[#C6FF33]',
    bar: 'bg-emerald-600 dark:bg-[#C6FF33]',
  },
  Pending: {
    text: 'text-orange-700 dark:text-orange-400',
    bg: 'bg-orange-100 border-orange-300 text-orange-800 dark:bg-orange-500/15 dark:border-orange-400/35 dark:text-orange-300',
    dot: 'bg-orange-500 dark:bg-orange-400',
    bar: 'bg-orange-500 dark:bg-orange-400',
  },
  'Not Collected': {
    text: 'text-red-700 dark:text-red-400',
    bg: 'bg-red-100 border-red-300 text-red-800 dark:bg-red-500/15 dark:border-red-400/35 dark:text-red-300',
    dot: 'bg-red-600 dark:bg-red-400',
    bar: 'bg-red-500 dark:bg-red-400',
  },
};
