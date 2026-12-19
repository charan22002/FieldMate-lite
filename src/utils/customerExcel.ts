import ExcelJS from 'exceljs';
import { Customer, RecoveryCustomerSummary } from '../types';
import {
  formatDateDisplay,
  formatLakhs,
  getTodayISO,
  sanitizeFilenamePart,
} from './format';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

const RUPEE_FORMAT = '"₹"#,##0';
const DATE_FORMAT = 'dd-mmm-yyyy';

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

async function triggerXlsxDownload(
  workbook: ExcelJS.Workbook,
  filename: string
): Promise<string> {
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

function appendRecoverySheet(
  workbook: ExcelJS.Workbook,
  recoverySummary: RecoveryCustomerSummary,
  reportDateDisplay: string
): void {
  const emiSheet = workbook.addWorksheet('EMI & Payment History', {
    properties: { tabColor: { argb: 'FFC6FF33' } },
    views: [{ state: 'frozen', ySplit: 12 }],
  });

  emiSheet.mergeCells('A1:E1');
  const title = emiSheet.getCell('A1');
  title.value = `EMI & Payment History — ${recoverySummary.customer.name}`;
  title.font = {
    name: 'Calibri',
    size: 14,
    bold: true,
    color: { argb: 'FF0A0F05' },
  };
  title.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFC6FF33' },
  };
  title.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  emiSheet.getRow(1).height = 32;

  emiSheet.mergeCells('A2:E2');
  const meta = emiSheet.getCell('A2');
  meta.value = `Customer ID: ${recoverySummary.displayId}  |  Generated: ${reportDateDisplay}`;
  meta.font = {
    name: 'Calibri',
    size: 10,
    italic: true,
    color: { argb: 'FF365314' },
  };
  meta.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFECFCCB' },
  };
  meta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  emiSheet.getRow(2).height = 20;

  const summaryRows: [string, ExcelJS.CellValue, string?][] = [
    ['Monthly EMI Amount', recoverySummary.monthlyEmi, RUPEE_FORMAT],
    ['Total EMIs', recoverySummary.totalEmis, '0'],
    ['Paid EMIs', recoverySummary.paidEmis, '0'],
    ['Remaining EMIs', recoverySummary.remainingEmis, '0'],
    ['Total Collected (All Payments)', recoverySummary.totalCollected, RUPEE_FORMAT],
    ['Current EMI Remaining Balance', recoverySummary.cycleRemaining, RUPEE_FORMAT],
    ['Current EMI Status', recoverySummary.status],
    [
      'Next Due Date',
      recoverySummary.customer.dueDate
        ? parseISODate(recoverySummary.customer.dueDate) ??
          recoverySummary.customer.dueDate
        : 'Not set',
      recoverySummary.customer.dueDate ? DATE_FORMAT : undefined,
    ],
  ];

  summaryRows.forEach(([label, value, fmt], idx) => {
    const rowNum = 4 + idx;
    emiSheet.mergeCells(`B${rowNum}:E${rowNum}`);
    const row = emiSheet.getRow(rowNum);
    row.getCell(1).value = label;
    row.getCell(2).value = value;
    row.height = 22;

    row.getCell(1).font = {
      name: 'Calibri',
      size: 10.5,
      bold: true,
      color: { argb: 'FF1F2937' },
    };
    row.getCell(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F4F6' },
    };
    row.getCell(1).border = THIN_BORDER;
    row.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const valCell = row.getCell(2);
    valCell.font = {
      name: 'Calibri',
      size: 10.5,
      bold: true,
      color: { argb: 'FF111827' },
    };
    valCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: idx % 2 === 1 ? 'FFFAFCF7' : 'FFFFFFFF' },
    };
    valCell.border = THIN_BORDER;
    valCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    if (fmt) valCell.numFmt = fmt;
  });

  emiSheet.getRow(12).height = 12;

  const headerRow = emiSheet.getRow(13);
  headerRow.values = [
    'Collection Date',
    'Amount Collected',
    'Payment Mode',
    'Receipt / UTR',
    'Notes',
  ];
  headerRow.height = 26;
  headerRow.eachCell((cell, col) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF101A08' },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: col === 2 ? 'right' : col === 1 ? 'center' : 'left',
      indent: col === 1 ? 0 : 1,
    };
    cell.border = THIN_BORDER;
  });

  const sortedEntries = [...recoverySummary.entries].sort((a, b) =>
    b.collectionDate.localeCompare(a.collectionDate)
  );

  if (sortedEntries.length === 0) {
    emiSheet.mergeCells('A14:E14');
    const empty = emiSheet.getCell('A14');
    empty.value = 'No EMI payments recorded yet.';
    empty.font = {
      name: 'Calibri',
      size: 10.5,
      italic: true,
      color: { argb: 'FF6B7280' },
    };
    empty.alignment = { vertical: 'middle', horizontal: 'center' };
    empty.border = THIN_BORDER;
    emiSheet.getRow(14).height = 24;
  } else {
    sortedEntries.forEach((entry, idx) => {
      const row = emiSheet.getRow(14 + idx);
      const parsedDate = parseISODate(entry.collectionDate);
      row.values = [
        parsedDate ?? entry.collectionDate,
        entry.amount,
        entry.paymentMode,
        entry.receiptRef || '',
        entry.notes || '',
      ];
      row.height = 22;

      const bg = idx % 2 === 1 ? 'FFF7FEE7' : 'FFFFFFFF';
      row.eachCell((cell, col) => {
        cell.border = THIN_BORDER;
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: bg },
        };
        cell.font = {
          name: 'Calibri',
          size: 10.5,
          color: { argb: 'FF111827' },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: col === 2 ? 'right' : col === 1 ? 'center' : 'left',
          indent: col === 1 ? 0 : 1,
        };
      });

      if (parsedDate) row.getCell(1).numFmt = DATE_FORMAT;
      row.getCell(2).numFmt = RUPEE_FORMAT;
      row.getCell(2).font = {
        name: 'Calibri',
        size: 10.5,
        bold: true,
        color: { argb: 'FF365314' },
      };
    });

    const lastRow = 13 + sortedEntries.length;
    const totalRow = emiSheet.getRow(lastRow + 1);
    totalRow.values = [
      'TOTAL',
      {
        formula: `SUM(B14:B${lastRow})`,
        result: sortedEntries.reduce((s, e) => s + e.amount, 0),
      },
      `${sortedEntries.length} ${sortedEntries.length === 1 ? 'payment' : 'payments'}`,
      '',
      '',
    ];
    totalRow.height = 24;
    totalRow.eachCell((cell, col) => {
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
        horizontal: col === 2 ? 'right' : 'left',
        indent: 1,
      };
    });
    totalRow.getCell(2).numFmt = RUPEE_FORMAT;

    emiSheet.autoFilter = {
      from: { row: 13, column: 1 },
      to: { row: lastRow, column: 5 },
    };
  }

  emiSheet.getColumn(1).width = 28;
  emiSheet.getColumn(2).width = 20;
  emiSheet.getColumn(3).width = 18;
  emiSheet.getColumn(4).width = 22;
  emiSheet.getColumn(5).width = 32;
}

export async function downloadIndividualCustomerReport(
  customer: Customer,
  displayId: string,
  matchingRecoverySummary?: RecoveryCustomerSummary | null
): Promise<string> {
  const reportDateISO = getTodayISO();
  const reportDateDisplay = formatDateDisplay(reportDateISO);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'FieldMate Lite';
  workbook.lastModifiedBy = 'Eeswar_charan';
  workbook.created = new Date();
  workbook.modified = new Date();

  const sheet = workbook.addWorksheet('Customer Details', {
    properties: { tabColor: { argb: 'FF101A08' } },
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  sheet.mergeCells('A1:C1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'FieldMate Lite — Individual Customer Report';
  titleCell.font = {
    name: 'Calibri',
    size: 15,
    bold: true,
    color: { argb: 'FFC6FF33' },
  };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF000000' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 34;

  sheet.mergeCells('A2:C2');
  const metaCell = sheet.getCell('A2');
  metaCell.value = `Report Generated: ${reportDateDisplay}  |  Developed by Eeswar_charan`;
  metaCell.font = {
    name: 'Calibri',
    size: 10,
    italic: true,
    color: { argb: 'FFA5B09A' },
  };
  metaCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF101A08' },
  };
  metaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  sheet.getRow(3).height = 10;

  const headerRow = sheet.getRow(4);
  headerRow.values = ['Field', 'Value', 'Remarks'];
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF171F0D' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    cell.border = THIN_BORDER;
  });

  const parsedFollowUp = parseISODate(customer.nextFollowUpDate);
  const rows: {
    label: string;
    value: ExcelJS.CellValue;
    numFmt?: string;
    remark?: string;
    highlight?: boolean;
  }[] = [
    { label: 'Customer ID', value: displayId },
    { label: 'Customer Name', value: customer.name, highlight: true },
    { label: 'Mobile Number', value: customer.mobile, numFmt: '@' },
    { label: 'Full Address', value: customer.address || customer.village || '—' },
    { label: 'Village', value: customer.village || '—' },
    { label: 'Customer Type', value: customer.customerType },
    { label: 'Property Type', value: customer.propertyType },
    {
      label: 'Required Loan Amount',
      value: customer.requiredLoanAmount,
      numFmt: RUPEE_FORMAT,
      remark:
        customer.requiredLoanAmount > 0
          ? formatLakhs(customer.requiredLoanAmount)
          : '',
      highlight: true,
    },
    { label: 'Application Status', value: customer.status },
    {
      label: 'Follow-up Date',
      value: parsedFollowUp ?? (customer.nextFollowUpDate || 'Not set'),
      numFmt: parsedFollowUp ? DATE_FORMAT : undefined,
    },
    { label: 'Notes', value: customer.notes || '—' },
  ];

  rows.forEach((item, idx) => {
    const row = sheet.getRow(5 + idx);
    row.values = [item.label, item.value, item.remark || ''];
    row.height = item.label === 'Notes' || item.label === 'Full Address' ? 32 : 24;

    const stripeBg = idx % 2 === 1 ? 'FFF8FAF5' : 'FFFFFFFF';
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: item.highlight && colNumber === 2 ? 'FFECFCCB' : stripeBg },
      };
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: colNumber === 1 || Boolean(item.highlight && colNumber === 2),
        color: {
          argb:
            colNumber === 3
              ? 'FF4B5563'
              : item.highlight && colNumber === 2
                ? 'FF365314'
                : 'FF111827',
        },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'left',
        indent: 1,
        wrapText: true,
      };
    });

    if (item.numFmt) {
      row.getCell(2).numFmt = item.numFmt;
    }
  });

  sheet.getColumn(1).width = 26;
  sheet.getColumn(2).width = 36;
  sheet.getColumn(3).width = 20;

  // Include EMI information and payment history when a matching recovery record exists
  if (matchingRecoverySummary) {
    appendRecoverySheet(workbook, matchingRecoverySummary, reportDateDisplay);
  }

  const safeName = sanitizeFilenamePart(customer.name, 'Customer');
  const safeId = sanitizeFilenamePart(displayId, 'ID');
  return triggerXlsxDownload(workbook, `Customer_${safeName}_${safeId}.xlsx`);
}

export async function downloadRecoveryCustomerIndividualReport(
  summary: RecoveryCustomerSummary
): Promise<string> {
  const reportDateISO = getTodayISO();
  const reportDateDisplay = formatDateDisplay(reportDateISO);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'FieldMate Lite';
  workbook.lastModifiedBy = 'Eeswar_charan';
  workbook.created = new Date();
  workbook.modified = new Date();

  const sheet = workbook.addWorksheet('Customer Details', {
    properties: { tabColor: { argb: 'FF101A08' } },
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  sheet.mergeCells('A1:C1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'FieldMate Lite — Recovery Customer Report';
  titleCell.font = {
    name: 'Calibri',
    size: 15,
    bold: true,
    color: { argb: 'FFC6FF33' },
  };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF000000' },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 34;

  sheet.mergeCells('A2:C2');
  const metaCell = sheet.getCell('A2');
  metaCell.value = `Report Generated: ${reportDateDisplay}  |  Developed by Eeswar_charan`;
  metaCell.font = {
    name: 'Calibri',
    size: 10,
    italic: true,
    color: { argb: 'FFA5B09A' },
  };
  metaCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF101A08' },
  };
  metaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  sheet.getRow(3).height = 10;

  const headerRow = sheet.getRow(4);
  headerRow.values = ['Field', 'Value', 'Remarks'];
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF171F0D' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    cell.border = THIN_BORDER;
  });

  const parsedDue = parseISODate(summary.customer.dueDate);
  const rows: {
    label: string;
    value: ExcelJS.CellValue;
    numFmt?: string;
    highlight?: boolean;
  }[] = [
    { label: 'Customer ID', value: summary.displayId },
    { label: 'Customer Name', value: summary.customer.name, highlight: true },
    { label: 'Mobile Number', value: summary.customer.mobile || '—', numFmt: '@' },
    {
      label: 'Full Address',
      value: summary.displayAddress || summary.customer.address || '—',
    },
    {
      label: 'Village',
      value: summary.customer.village || summary.displayAddress || '—',
    },
    { label: 'Monthly EMI Amount', value: summary.monthlyEmi, numFmt: RUPEE_FORMAT, highlight: true },
    { label: 'Total EMIs', value: summary.totalEmis, numFmt: '0' },
    { label: 'Paid EMIs', value: summary.paidEmis, numFmt: '0' },
    { label: 'Remaining EMIs', value: summary.remainingEmis, numFmt: '0' },
    { label: 'Current EMI Status', value: summary.status },
    {
      label: 'Due Date',
      value: parsedDue ?? (summary.customer.dueDate || 'Not set'),
      numFmt: parsedDue ? DATE_FORMAT : undefined,
    },
    { label: 'Notes', value: summary.customer.notes || '—' },
  ];

  rows.forEach((item, idx) => {
    const row = sheet.getRow(5 + idx);
    row.values = [item.label, item.value, ''];
    row.height = item.label === 'Notes' || item.label === 'Full Address' ? 32 : 24;
    const stripeBg = idx % 2 === 1 ? 'FFF8FAF5' : 'FFFFFFFF';
    row.eachCell((cell, colNumber) => {
      cell.border = THIN_BORDER;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: item.highlight && colNumber === 2 ? 'FFECFCCB' : stripeBg },
      };
      cell.font = {
        name: 'Calibri',
        size: 11,
        bold: colNumber === 1 || Boolean(item.highlight && colNumber === 2),
        color: {
          argb: item.highlight && colNumber === 2 ? 'FF365314' : 'FF111827',
        },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'left',
        indent: 1,
        wrapText: true,
      };
    });
    if (item.numFmt) row.getCell(2).numFmt = item.numFmt;
  });

  sheet.getColumn(1).width = 26;
  sheet.getColumn(2).width = 36;
  sheet.getColumn(3).width = 18;

  appendRecoverySheet(workbook, summary, reportDateDisplay);

  const safeName = sanitizeFilenamePart(summary.customer.name, 'Customer');
  const safeId = sanitizeFilenamePart(summary.displayId, 'ID');
  return triggerXlsxDownload(workbook, `Customer_${safeName}_${safeId}.xlsx`);
}
