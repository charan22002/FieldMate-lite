import ExcelJS from 'exceljs';
import { RecoveryCustomerSummary, RecoveryEntry } from '../types';
import { getTodayISO } from './format';

interface CollectedEmiRow {
  customerId: string;
  customerName: string;
  mobile: string;
  address: string;
  village: string;
  emiAmount: number;
  amountCollected: number;
  collectionDate: string;
  paymentMode: string;
  emiNumber: number;
}

interface PendingEmiRow {
  customerId: string;
  customerName: string;
  mobile: string;
  address: string;
  village: string;
  emiAmount: number;
  amountAlreadyCollected: number;
  remainingAmount: number;
  dueDate: string;
  emiNumber: number;
  status: 'Partial Payment' | 'Not Collected';
}

interface EmiBucket {
  emiNumber: number;
  allocated: number;
  completionDate: string;
  modes: string[];
}

function parseISODate(iso: string): Date | null {
  if (!iso) return null;
  const parts = iso.split('-');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return null;
  }
  return new Date(y, m - 1, d);
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatReportDateHyphen(iso: string): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso;
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mmm = MONTH_SHORT[parsed.getMonth()] ?? '';
  const yyyy = parsed.getFullYear();
  return `${dd}-${mmm}-${yyyy}`;
}

function buildReportRows(summaries: RecoveryCustomerSummary[]): {
  collectedRows: CollectedEmiRow[];
  pendingRows: PendingEmiRow[];
  totalRecoveryCustomers: number;
  totalEmiAmount: number;
  totalCollectedAmount: number;
  totalPendingAmount: number;
  totalPaidEmis: number;
  totalRemainingEmis: number;
  collectedCustomerCount: number;
  pendingCustomerCount: number;
} {
  const collectedRows: CollectedEmiRow[] = [];
  const pendingRows: PendingEmiRow[] = [];

  let totalEmiAmount = 0;
  let totalCollectedAmount = 0;
  let totalPaidEmis = 0;
  let totalRemainingEmis = 0;
  let collectedCustomerCount = 0;
  let pendingCustomerCount = 0;

  for (const summary of summaries) {
    const {
      customer,
      displayId,
      displayAddress,
      monthlyEmi,
      totalEmis,
      isLegacyOrDeleted,
    } = summary;

    const address = displayAddress || customer.address || customer.village || '';
    const village = customer.village || customer.address || '';

    // Sort payments chronologically so instalments fill in exact order with actual dates
    const sortedEntries: RecoveryEntry[] = [...summary.entries].sort((a, b) => {
      const byDate = a.collectionDate.localeCompare(b.collectionDate);
      if (byDate !== 0) return byDate;
      return a.createdAt.localeCompare(b.createdAt);
    });

    const customerTotalCollected = sortedEntries.reduce(
      (sum, e) => sum + e.amount,
      0
    );
    totalCollectedAmount += customerTotalCollected;

    // Archived / deleted recovery account history: preserve recorded payments in Collected only
    if (isLegacyOrDeleted) {
      sortedEntries.forEach((entry, index) => {
        collectedRows.push({
          customerId: displayId,
          customerName: customer.name,
          mobile: customer.mobile,
          address: entry.villageSnapshot || address,
          village: entry.villageSnapshot || village,
          emiAmount: entry.amount,
          amountCollected: entry.amount,
          collectionDate: entry.collectionDate,
          paymentMode: entry.paymentMode,
          emiNumber: index + 1,
        });
      });
      totalPaidEmis += sortedEntries.length;
      collectedCustomerCount += 1;
      continue;
    }

    totalEmiAmount += monthlyEmi;

    // Allocate payments into sequential EMI instalment buckets (no duplicates, no future EMIs)
    const safeEmi = monthlyEmi > 0 ? monthlyEmi : 0;
    const safeTotalEmis = totalEmis >= 1 ? totalEmis : 1;
    const buckets: EmiBucket[] = [];

    if (safeEmi > 0) {
      let currentIdx = 0;

      for (const entry of sortedEntries) {
        let remaining = entry.amount;
        while (remaining > 0 && currentIdx < safeTotalEmis) {
          if (!buckets[currentIdx]) {
            buckets[currentIdx] = {
              emiNumber: currentIdx + 1,
              allocated: 0,
              completionDate: entry.collectionDate,
              modes: [],
            };
          }
          const bucket = buckets[currentIdx];
          const needed = Math.max(0, safeEmi - bucket.allocated);
          const applied = Math.min(remaining, needed);

          if (applied > 0) {
            bucket.allocated += applied;
            bucket.completionDate = entry.collectionDate;
            if (!bucket.modes.includes(entry.paymentMode)) {
              bucket.modes.push(entry.paymentMode);
            }
            remaining -= applied;
          }

          if (bucket.allocated >= safeEmi) {
            currentIdx += 1;
          } else {
            break;
          }
        }
      }
    }

    let paidEmisForCustomer = 0;
    let partialBucket: EmiBucket | null = null;

    for (const bucket of buckets) {
      if (!bucket) continue;
      if (safeEmi > 0 && bucket.allocated >= safeEmi) {
        paidEmisForCustomer += 1;
        collectedRows.push({
          customerId: displayId,
          customerName: customer.name,
          mobile: customer.mobile,
          address,
          village,
          emiAmount: safeEmi,
          amountCollected: bucket.allocated,
          collectionDate: bucket.completionDate,
          paymentMode: bucket.modes.join(' / '),
          emiNumber: bucket.emiNumber,
        });
      } else if (bucket.allocated > 0) {
        partialBucket = bucket;
      }
    }

    const remainingEmisForCustomer = Math.max(
      0,
      safeTotalEmis - paidEmisForCustomer
    );
    totalPaidEmis += paidEmisForCustomer;
    totalRemainingEmis += remainingEmisForCustomer;

    // Decide whether the customer belongs in Collected or Pending for the current cycle
    const isFullyPaidLoan =
      safeEmi > 0 && paidEmisForCustomer >= safeTotalEmis;
    const isCurrentCycleCollected =
      isFullyPaidLoan || summary.status === 'Collected';

    if (isCurrentCycleCollected && !partialBucket) {
      collectedCustomerCount += 1;
    } else {
      pendingCustomerCount += 1;
      const nextEmiNumber = Math.min(safeTotalEmis, paidEmisForCustomer + 1);
      const alreadyPaid = partialBucket ? partialBucket.allocated : 0;
      const remainingAmount = Math.max(0, safeEmi - alreadyPaid);

      pendingRows.push({
        customerId: displayId,
        customerName: customer.name,
        mobile: customer.mobile,
        address,
        village,
        emiAmount: safeEmi,
        amountAlreadyCollected: alreadyPaid,
        remainingAmount,
        dueDate: customer.dueDate || '',
        emiNumber: nextEmiNumber,
        status: alreadyPaid > 0 ? 'Partial Payment' : 'Not Collected',
      });
    }
  }

  // Sort Collected newest collection date first, then customer name
  collectedRows.sort((a, b) => {
    const byDate = b.collectionDate.localeCompare(a.collectionDate);
    if (byDate !== 0) return byDate;
    const byName = a.customerName.localeCompare(b.customerName);
    if (byName !== 0) return byName;
    return a.emiNumber - b.emiNumber;
  });

  // Sort Pending with Partial Payments first, then earliest due date, then customer name
  pendingRows.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'Partial Payment' ? -1 : 1;
    }
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (!a.dueDate && b.dueDate) return 1;
    if (a.dueDate && !b.dueDate) return -1;
    return a.customerName.localeCompare(b.customerName);
  });

  const totalPendingAmount = pendingRows.reduce(
    (sum, row) => sum + row.remainingAmount,
    0
  );

  return {
    collectedRows,
    pendingRows,
    totalRecoveryCustomers: summaries.length,
    totalEmiAmount,
    totalCollectedAmount,
    totalPendingAmount,
    totalPaidEmis,
    totalRemainingEmis,
    collectedCustomerCount,
    pendingCustomerCount,
  };
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

const RUPEE_FORMAT = '"₹"#,##0';
const DATE_FORMAT = 'dd-mmm-yyyy';

function autoFitColumns(
  sheet: ExcelJS.Worksheet,
  minWidth = 12,
  maxWidth = 42,
  skipTitleRows = 0
): void {
  sheet.columns.forEach((column, colIdx) => {
    let maxLen = minWidth;
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber <= skipTitleRows) return;
      const cell = row.getCell(colIdx + 1);
      if (cell.isMerged) return;
      const val = cell.value;
      if (val === null || val === undefined) return;
      let text = '';
      if (val instanceof Date) {
        text = 'DD-MMM-YYYY';
      } else if (typeof val === 'number') {
        text =
          cell.numFmt === RUPEE_FORMAT
            ? `₹${val.toLocaleString('en-IN')}`
            : String(val);
      } else if (typeof val === 'object' && 'result' in val) {
        const res = val.result;
        if (typeof res === 'number') {
          text =
            cell.numFmt === RUPEE_FORMAT
              ? `₹${res.toLocaleString('en-IN')}`
              : String(res);
        } else {
          text = String(res ?? '');
        }
      } else {
        text = String(val);
      }
      if (text.length + 4 > maxLen) {
        maxLen = text.length + 4;
      }
    });
    column.width = Math.min(maxWidth, Math.max(minWidth, maxLen));
  });
}

export async function downloadRecoveryFinalExcelReport(
  summaries: RecoveryCustomerSummary[],
  reportByName?: string
): Promise<string> {
  const now = new Date();
  const reportDateISO = getTodayISO();
  const reportDateDisplay = formatReportDateHyphen(reportDateISO);
  const reportTimeDisplay = now
    .toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();

  // Use the exact current app profile name passed from FieldMate Lite state
  // (single source of truth shared with the header and Settings).
  const reportBy = reportByName?.trim() || 'User';
  const data = buildReportRows(summaries);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = reportBy;
  workbook.lastModifiedBy = reportBy;
  workbook.created = now;
  workbook.modified = now;

  // ===========================================================================
  // SHEET 1: Recovery Summary (Dark headers)
  // ===========================================================================
  const summarySheet = workbook.addWorksheet('Recovery Summary', {
    properties: { tabColor: { argb: 'FF101A08' } },
    views: [{ state: 'frozen', ySplit: 8 }],
  });

  summarySheet.mergeCells('A1:C1');
  const sumTitle = summarySheet.getCell('A1');
  sumTitle.value = 'FieldMate Lite — DR Report';
  sumTitle.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFC6FF33' } };
  sumTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF000000' },
  };
  sumTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(1).height = 34;

  summarySheet.mergeCells('A2:C2');
  const sumMeta = summarySheet.getCell('A2');
  sumMeta.value = `Report Generated: ${reportDateDisplay}, ${reportTimeDisplay}  |  Developed by Eeswar_charan`;
  sumMeta.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFA5B09A' } };
  sumMeta.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF101A08' },
  };
  sumMeta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(2).height = 22;

  const reportInfoRows: [string, string][] = [
    ['Report Name', 'DR Report'],
    ['Report By', reportBy],
    ['Report Date', reportDateDisplay],
    ['Report Time', reportTimeDisplay],
  ];
  reportInfoRows.forEach(([label, val], i) => {
    const r = summarySheet.getRow(3 + i);
    r.height = 22;
    summarySheet.mergeCells(`B${3 + i}:C${3 + i}`);
    const labelCell = r.getCell(1);
    labelCell.value = label;
    labelCell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF101A08' } };
    labelCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFECFCCB' },
    };
    labelCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    labelCell.border = THIN_BORDER;

    const valCell = r.getCell(2);
    valCell.value = val;
    valCell.font = {
      name: 'Calibri',
      size: 10.5,
      bold: label === 'Report By',
      color: { argb: 'FF111827' },
    };
    valCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFFFFFF' },
    };
    valCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    valCell.border = THIN_BORDER;
    r.getCell(3).border = THIN_BORDER;
  });

  summarySheet.getRow(7).height = 10;

  const summaryHeaderRow = summarySheet.getRow(8);
  summaryHeaderRow.values = ['Metric', 'Value', 'Notes'];
  summaryHeaderRow.height = 26;
  summaryHeaderRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF171F0D' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    cell.border = THIN_BORDER;
  });
  summaryHeaderRow.getCell(2).alignment = {
    vertical: 'middle',
    horizontal: 'right',
    indent: 1,
  };

  const summaryMetrics: {
    label: string;
    value: ExcelJS.CellValue;
    numFmt?: string;
    note: string;
    highlight?: 'lime' | 'orange';
  }[] = [
    {
      label: 'Total Recovery Customers',
      value: data.totalRecoveryCustomers,
      numFmt: '#,##0',
      note: 'Independent recovery accounts (incl. archived history)',
    },
    {
      label: 'Total EMI Amount',
      value: data.totalEmiAmount,
      numFmt: RUPEE_FORMAT,
      note: 'Combined monthly scheduled EMI across active accounts',
    },
    {
      label: 'Total Collected Amount',
      value: data.totalCollectedAmount,
      numFmt: RUPEE_FORMAT,
      note: 'All recorded EMI payments collected to date',
      highlight: 'lime',
    },
    {
      label: 'Total Pending Amount',
      value: data.pendingRows.length > 0
        ? {
            formula: `SUM(Pending!H5:H${4 + data.pendingRows.length})`,
            result: data.totalPendingAmount,
          }
        : 0,
      numFmt: RUPEE_FORMAT,
      note: 'Unpaid & partial balance on current Pending sheet',
      highlight: 'orange',
    },
    {
      label: 'Total Paid EMIs',
      value: data.collectedRows.length,
      numFmt: '#,##0',
      note: 'Fully paid EMI instalments (matches Collected sheet)',
      highlight: 'lime',
    },
    {
      label: 'Total Remaining EMIs',
      value: data.totalRemainingEmis,
      numFmt: '#,##0',
      note: 'Remaining scheduled instalments across active accounts',
    },
    {
      label: 'Collected Customer Count',
      value: data.collectedCustomerCount,
      numFmt: '#,##0',
      note: 'Accounts with current scheduled EMI fully collected',
      highlight: 'lime',
    },
    {
      label: 'Pending Customer Count',
      value: data.pendingCustomerCount,
      numFmt: '#,##0',
      note: 'Accounts with unpaid or partially paid current EMI',
      highlight: 'orange',
    },
  ];

  summaryMetrics.forEach((metric, idx) => {
    const row = summarySheet.getRow(9 + idx);
    row.values = [metric.label, metric.value, metric.note];
    row.height = 24;

    const stripeBg = idx % 2 === 1 ? 'FFF8FAF5' : 'FFFFFFFF';
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: stripeBg },
      };
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: colNumber <= 2,
        color: { argb: colNumber === 3 ? 'FF4B5563' : 'FF111827' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 2 ? 'right' : 'left',
        indent: 1,
      };
    });

    if (metric.numFmt) {
      row.getCell(2).numFmt = metric.numFmt;
    }

    if (metric.highlight === 'lime') {
      row.getCell(2).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFECFCCB' },
      };
      row.getCell(2).font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FF365314' },
      };
    } else if (metric.highlight === 'orange') {
      row.getCell(2).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEDD5' },
      };
      row.getCell(2).font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FF9A3412' },
      };
    }
  });

  summarySheet.autoFilter = {
    from: { row: 8, column: 1 },
    to: { row: 8 + summaryMetrics.length, column: 3 },
  };
  autoFitColumns(summarySheet, 20, 48, 7);
  summarySheet.getColumn(1).width = Math.max(summarySheet.getColumn(1).width ?? 28, 30);
  summarySheet.getColumn(2).width = Math.max(summarySheet.getColumn(2).width ?? 18, 20);
  summarySheet.getColumn(3).width = Math.max(summarySheet.getColumn(3).width ?? 42, 46);

  // ===========================================================================
  // SHEET 2: Collected (Lime Green headers)
  // ===========================================================================
  const collectedSheet = workbook.addWorksheet('Collected', {
    properties: { tabColor: { argb: 'FFC6FF33' } },
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const collectedHeaders = [
    'Customer ID',
    'Customer Name',
    'Mobile Number',
    'Address',
    'Village',
    'EMI Amount',
    'Amount Collected',
    'Collection Date',
    'Payment Mode',
    'EMI Number',
  ];

  collectedSheet.mergeCells('A1:J1');
  const colTitle = collectedSheet.getCell('A1');
  colTitle.value = 'Collected EMIs — Fully Paid Instalments';
  colTitle.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF0A0F05' } };
  colTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFC6FF33' },
  };
  colTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  collectedSheet.getRow(1).height = 32;

  collectedSheet.mergeCells('A2:J2');
  const colMeta = collectedSheet.getCell('A2');
  colMeta.value = `Report By: ${reportBy}  |  Report Date: ${reportDateDisplay}  |  Report Time: ${reportTimeDisplay}  |  Total Fully Paid EMIs: ${data.collectedRows.length}`;
  colMeta.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF365314' } };
  colMeta.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFECFCCB' },
  };
  colMeta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  collectedSheet.getRow(2).height = 21;

  collectedSheet.getRow(3).height = 8;

  const colHeaderRow = collectedSheet.getRow(4);
  colHeaderRow.values = collectedHeaders;
  colHeaderRow.height = 26;
  colHeaderRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0A0F05' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFC6FF33' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: colNumber === 6 || colNumber === 7 ? 'right' : colNumber === 8 || colNumber === 10 ? 'center' : 'left',
      wrapText: true,
    };
    cell.border = THIN_BORDER;
  });

  if (data.collectedRows.length === 0) {
    collectedSheet.mergeCells('A5:J5');
    const emptyCell = collectedSheet.getCell('A5');
    emptyCell.value = 'No fully collected EMI records found.';
    emptyCell.font = { name: 'Calibri', size: 11, italic: true, color: { argb: 'FF6B7280' } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    emptyCell.border = THIN_BORDER;
    collectedSheet.getRow(5).height = 26;
  } else {
    data.collectedRows.forEach((item, idx) => {
      const row = collectedSheet.getRow(5 + idx);
      const parsedDate = parseISODate(item.collectionDate);
      row.values = [
        item.customerId,
        item.customerName,
        item.mobile,
        item.address,
        item.village,
        item.emiAmount,
        item.amountCollected,
        parsedDate ?? item.collectionDate,
        item.paymentMode,
        item.emiNumber,
      ];
      row.height = 22;

      const bg = idx % 2 === 1 ? 'FFF7FEE7' : 'FFFFFFFF';
      row.eachCell((cell, colNumber) => {
        cell.border = THIN_BORDER;
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: bg },
        };
        cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF111827' } };
        cell.alignment = {
          vertical: 'middle',
          horizontal:
            colNumber === 6 || colNumber === 7
              ? 'right'
              : colNumber === 8 || colNumber === 10
                ? 'center'
                : 'left',
        };
      });

      row.getCell(3).numFmt = '@';
      row.getCell(6).numFmt = RUPEE_FORMAT;
      row.getCell(7).numFmt = RUPEE_FORMAT;
      row.getCell(7).font = {
        name: 'Calibri',
        size: 10.5,
        bold: true,
        color: { argb: 'FF365314' },
      };
      if (parsedDate) {
        row.getCell(8).numFmt = DATE_FORMAT;
      }
      row.getCell(10).numFmt = '0';
    });

    const lastColRow = 4 + data.collectedRows.length;
    const totalRow = collectedSheet.getRow(lastColRow + 1);
    totalRow.values = [
      'TOTAL',
      `${data.collectedRows.length} EMIs`,
      '',
      '',
      '',
      {
        formula: `SUM(F5:F${lastColRow})`,
        result: data.collectedRows.reduce((s, r) => s + r.emiAmount, 0),
      },
      {
        formula: `SUM(G5:G${lastColRow})`,
        result: data.collectedRows.reduce((s, r) => s + r.amountCollected, 0),
      },
      '',
      '',
      '',
    ];
    totalRow.height = 24;
    totalRow.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFECFCCB' },
      };
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FF0A0F05' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 6 || colNumber === 7 ? 'right' : 'left',
      };
    });
    totalRow.getCell(6).numFmt = RUPEE_FORMAT;
    totalRow.getCell(7).numFmt = RUPEE_FORMAT;

    collectedSheet.autoFilter = {
      from: { row: 4, column: 1 },
      to: { row: lastColRow, column: collectedHeaders.length },
    };
  }

  autoFitColumns(collectedSheet, 13, 36, 3);

  // ===========================================================================
  // SHEET 3: Pending (Orange headers)
  // ===========================================================================
  const pendingSheet = workbook.addWorksheet('Pending', {
    properties: { tabColor: { argb: 'FFF97316' } },
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const pendingHeaders = [
    'Customer ID',
    'Customer Name',
    'Mobile Number',
    'Address',
    'Village',
    'EMI Amount',
    'Amount Already Collected',
    'Remaining Amount',
    'Due Date',
    'EMI Number',
    'Status',
  ];

  pendingSheet.mergeCells('A1:K1');
  const pendTitle = pendingSheet.getCell('A1');
  pendTitle.value = 'Pending EMIs — Unpaid & Partially Paid Instalments';
  pendTitle.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  pendTitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFEA580C' },
  };
  pendTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  pendingSheet.getRow(1).height = 32;

  pendingSheet.mergeCells('A2:K2');
  const pendMeta = pendingSheet.getCell('A2');
  pendMeta.value = `Report By: ${reportBy}  |  Report Date: ${reportDateDisplay}  |  Report Time: ${reportTimeDisplay}  |  Total Pending Accounts: ${data.pendingRows.length}`;
  pendMeta.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF9A3412' } };
  pendMeta.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFEDD5' },
  };
  pendMeta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  pendingSheet.getRow(2).height = 21;

  pendingSheet.getRow(3).height = 8;

  const pendHeaderRow = pendingSheet.getRow(4);
  pendHeaderRow.values = pendingHeaders;
  pendHeaderRow.height = 28;
  pendHeaderRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF97316' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal:
        colNumber >= 6 && colNumber <= 8
          ? 'right'
          : colNumber >= 9
            ? 'center'
            : 'left',
      wrapText: true,
    };
    cell.border = THIN_BORDER;
  });

  if (data.pendingRows.length === 0) {
    pendingSheet.mergeCells('A5:K5');
    const emptyCell = pendingSheet.getCell('A5');
    emptyCell.value = 'No pending or partially paid EMI records found.';
    emptyCell.font = { name: 'Calibri', size: 11, italic: true, color: { argb: 'FF6B7280' } };
    emptyCell.alignment = { vertical: 'middle', horizontal: 'center' };
    emptyCell.border = THIN_BORDER;
    pendingSheet.getRow(5).height = 26;
  } else {
    data.pendingRows.forEach((item, idx) => {
      const row = pendingSheet.getRow(5 + idx);
      const parsedDue = parseISODate(item.dueDate);
      row.values = [
        item.customerId,
        item.customerName,
        item.mobile,
        item.address,
        item.village,
        item.emiAmount,
        item.amountAlreadyCollected,
        item.remainingAmount,
        parsedDue ?? (item.dueDate || 'Not set'),
        item.emiNumber,
        item.status,
      ];
      row.height = 22;

      const isPartial = item.status === 'Partial Payment';
      const bg = idx % 2 === 1 ? 'FFFFF7ED' : 'FFFFFFFF';
      row.eachCell((cell, colNumber) => {
        cell.border = THIN_BORDER;
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: bg },
        };
        cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF111827' } };
        cell.alignment = {
          vertical: 'middle',
          horizontal:
            colNumber >= 6 && colNumber <= 8
              ? 'right'
              : colNumber >= 9
                ? 'center'
                : 'left',
        };
      });

      row.getCell(3).numFmt = '@';
      row.getCell(6).numFmt = RUPEE_FORMAT;
      row.getCell(7).numFmt = RUPEE_FORMAT;
      row.getCell(8).numFmt = RUPEE_FORMAT;
      row.getCell(8).font = {
        name: 'Calibri',
        size: 10.5,
        bold: true,
        color: { argb: isPartial ? 'FFC2410C' : 'FFB91C1C' },
      };
      if (parsedDue) {
        row.getCell(9).numFmt = DATE_FORMAT;
      }
      row.getCell(10).numFmt = '0';

      const statusCell = row.getCell(11);
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isPartial ? 'FFFFEDD5' : 'FFFEE2E2' },
      };
      statusCell.font = {
        name: 'Calibri',
        size: 10,
        bold: true,
        color: { argb: isPartial ? 'FF9A3412' : 'FF991B1B' },
      };
    });

    const lastPendRow = 4 + data.pendingRows.length;
    const totalRow = pendingSheet.getRow(lastPendRow + 1);
    totalRow.values = [
      'TOTAL',
      `${data.pendingRows.length} Pending`,
      '',
      '',
      '',
      {
        formula: `SUM(F5:F${lastPendRow})`,
        result: data.pendingRows.reduce((s, r) => s + r.emiAmount, 0),
      },
      {
        formula: `SUM(G5:G${lastPendRow})`,
        result: data.pendingRows.reduce(
          (s, r) => s + r.amountAlreadyCollected,
          0
        ),
      },
      {
        formula: `SUM(H5:H${lastPendRow})`,
        result: data.totalPendingAmount,
      },
      '',
      '',
      '',
    ];
    totalRow.height = 24;
    totalRow.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEDD5' },
      };
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FF7C2D12' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber >= 6 && colNumber <= 8 ? 'right' : 'left',
      };
    });
    totalRow.getCell(6).numFmt = RUPEE_FORMAT;
    totalRow.getCell(7).numFmt = RUPEE_FORMAT;
    totalRow.getCell(8).numFmt = RUPEE_FORMAT;

    pendingSheet.autoFilter = {
      from: { row: 4, column: 1 },
      to: { row: lastPendRow, column: pendingHeaders.length },
    };
  }

  autoFitColumns(pendingSheet, 13, 36, 3);

  // ===========================================================================
  // Generate and trigger genuine .xlsx download
  // ===========================================================================
  const filename = `DR_Report_${reportDateISO}.xlsx`;
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}
