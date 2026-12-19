import { CollectionStatus } from '../types';

export const ONE_LAKH = 100000;

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
}

export function formatIndianNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
}

/**
 * Converts a Lakhs input string or number (e.g., 5 or 7.5) into exact integer Rupees.
 */
export function lakhsToRupees(lakhs: string | number): number {
  const num = typeof lakhs === 'string' ? Number(lakhs.trim()) : lakhs;
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * ONE_LAKH);
}

/**
 * Converts exact Rupees back to a clean Lakhs input string (e.g., 750000 -> "7.5", 500000 -> "5").
 */
export function rupeesToLakhsInput(rupees: number): string {
  if (!Number.isFinite(rupees) || rupees <= 0) return '';
  const val = rupees / ONE_LAKH;
  return Number(val.toFixed(4)).toString();
}

/**
 * Displays exact Rupees consistently in Lakhs format (e.g., ₹5 L, ₹7.5 L, ₹10 L, ₹25 L).
 */
export function formatLakhs(rupees: number): string {
  const safe = Number.isFinite(rupees) ? rupees : 0;
  if (safe === 0) return '₹0 L';
  const sign = safe < 0 ? '-' : '';
  const absLakhs = Math.abs(safe) / ONE_LAKH;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(absLakhs);
  return `${sign}₹${formatted} L`;
}

/**
 * Computes recovery collection status based on expected amount and total collected rupees.
 */
export function getCollectionStatus(
  expectedAmount: number,
  totalCollected: number
): CollectionStatus {
  const collected = Math.max(0, Number(totalCollected) || 0);
  const expected = Math.max(0, Number(expectedAmount) || 0);

  if (collected <= 0) return 'Not Collected';
  if (expected > 0 && collected < expected) return 'Pending';
  return 'Collected';
}

/**
 * Returns local calendar date as YYYY-MM-DD (safe across Indian Standard Time & local devices).
 */
export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthPrefix(): string {
  return getTodayISO().slice(0, 7); // YYYY-MM
}

export function formatMonthLabel(monthPrefix: string): string {
  const parts = monthPrefix.split('-');
  if (parts.length !== 2) return monthPrefix;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  if (Number.isNaN(year) || Number.isNaN(month)) return monthPrefix;
  return new Date(year, month, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return 'Not set';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
    return isoDate;
  }
  const date = new Date(year, month, day);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats an ISO timestamp in Indian date format with 12-hour time:
 * e.g., "19 Dec 2026, 04:30 PM"
 */
export function formatDateTimeIN(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const datePart = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date
    .toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();
  return `${datePart}, ${timePart}`;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export interface EmiResult {
  monthlyEmi: number;
  totalRepayment: number;
  totalInterest: number;
  totalMonths: number;
}

/**
 * Standard reducing-balance EMI calculation (takes principal in exact Rupees).
 */
export function calculateEMI(
  principalRupees: number,
  annualInterestRate: number,
  tenureYears: number
): EmiResult | null {
  if (
    !Number.isFinite(principalRupees) ||
    !Number.isFinite(annualInterestRate) ||
    !Number.isFinite(tenureYears) ||
    principalRupees <= 0 ||
    annualInterestRate < 0 ||
    tenureYears <= 0
  ) {
    return null;
  }

  const totalMonths = Math.round(tenureYears * 12);
  if (totalMonths <= 0) return null;

  const monthlyRate = annualInterestRate / 12 / 100;
  let monthlyEmi = 0;

  if (monthlyRate === 0) {
    monthlyEmi = principalRupees / totalMonths;
  } else {
    const factor = Math.pow(1 + monthlyRate, totalMonths);
    monthlyEmi = (principalRupees * monthlyRate * factor) / (factor - 1);
  }

  const totalRepayment = monthlyEmi * totalMonths;
  const totalInterest = Math.max(0, totalRepayment - principalRupees);

  return {
    monthlyEmi,
    totalRepayment,
    totalInterest,
    totalMonths,
  };
}

/**
 * Formats an Indian or international mobile number for WhatsApp click-to-chat (wa.me).
 * Prepends 91 for standard 10-digit Indian numbers.
 */
export function formatWhatsAppNumber(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function getWhatsAppUrl(mobile: string, message?: string): string {
  const phone = formatWhatsAppNumber(mobile);
  if (!phone) return '';
  const base = `https://wa.me/${phone}`;
  const cleanMsg = message?.trim();
  return cleanMsg ? `${base}?text=${encodeURIComponent(cleanMsg)}` : base;
}

export function sanitizeFilenamePart(value: string, fallback = 'Item'): string {
  const cleaned = value
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

/**
 * Global reusable Title Case formatter for user-entered text fields:
 * trims leading/trailing spaces, collapses multiple spaces into one,
 * capitalizes the first letter of every word, and converts remaining letters
 * to lowercase.
 *
 * Examples:
 * - "charan" -> "Charan"
 * - "door no 12, main road" -> "Door No 12, Main Road"
 * - "payment collected successfully" -> "Payment Collected Successfully"
 */
export function formatTitleCase(
  value: string,
  options?: { preserveNewlines?: boolean }
): string {
  if (!value) return '';
  if (options?.preserveNewlines) {
    return value
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) =>
        line
          .trim()
          .replace(/[ \t]+/g, ' ')
          .split(' ')
          .filter(Boolean)
          .map(
            (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
          )
          .join(' ')
      )
      .join('\n')
      .replace(/^\n+|\n+$/g, '');
  }
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Live-typing variant of formatTitleCase: strips leading spaces, collapses
 * consecutive horizontal spaces, and applies Title Case to every word while
 * preserving a single trailing space (and line breaks for textareas) so users
 * can type multi-word text naturally.
 */
export function formatTitleCaseTyping(
  value: string,
  options?: { preserveNewlines?: boolean }
): string {
  if (!value) return '';
  if (options?.preserveNewlines) {
    return value
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) =>
        line
          .replace(/^[ \t]+/, '')
          .replace(/[ \t]{2,}/g, ' ')
          .split(' ')
          .map((word) =>
            word
              ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
              : ''
          )
          .join(' ')
      )
      .join('\n');
  }
  return value
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .split(' ')
    .map((word) =>
      word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''
    )
    .join(' ');
}

export const formatPersonName = (value: string): string =>
  formatTitleCase(value);

export const formatPersonNameTyping = (value: string): string =>
  formatTitleCaseTyping(value);

