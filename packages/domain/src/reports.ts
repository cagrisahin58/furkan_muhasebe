import type { Invoice, JournalEntry, Payment, ReportEnvelope, TrialBalanceRow } from "@furkan/shared";
import { add, decimal, money } from "./money.js";

export function envelope<T extends Record<string, unknown>>(
  rows: T[],
  totals: Record<string, string> = {}
): ReportEnvelope<T> {
  return {
    rows,
    totals,
    generatedAt: new Date().toISOString()
  };
}

export function trialBalanceTotals(rows: TrialBalanceRow[]): Record<string, string> {
  return {
    debit: add(rows.map((row) => row.debit)),
    credit: add(rows.map((row) => row.credit)),
    balanceDebit: add(rows.map((row) => row.balanceDebit)),
    balanceCredit: add(rows.map((row) => row.balanceCredit))
  };
}

export function vatSummary(invoices: Invoice[], companyId: string, from?: string, to?: string) {
  const rows = invoices
    .filter((invoice) => {
      if (invoice.companyId !== companyId || invoice.status !== "approved") return false;
      if (from && invoice.issueDate < from) return false;
      if (to && invoice.issueDate > to) return false;
      return true;
    })
    .flatMap((invoice) =>
      invoice.lines.map((line) => ({
        invoiceId: invoice.id,
        number: invoice.number,
        type: invoice.type,
        issueDate: invoice.issueDate,
        taxRate: line.taxRate,
        netAmount: line.netAmount,
        taxAmount: line.taxAmount
      }))
    );

  const grouped = new Map<string, { rate: string; salesVat: string; purchaseVat: string }>();
  for (const row of rows) {
    const item = grouped.get(row.taxRate) ?? { rate: row.taxRate, salesVat: "0.00", purchaseVat: "0.00" };
    if (row.type === "sales") item.salesVat = money(decimal(item.salesVat).plus(row.taxAmount));
    else item.purchaseVat = money(decimal(item.purchaseVat).plus(row.taxAmount));
    grouped.set(row.taxRate, item);
  }

  return Array.from(grouped.values()).map((item) => ({
    ...item,
    payableVat: money(decimal(item.salesVat).minus(item.purchaseVat))
  }));
}

export function contactStatement(entries: JournalEntry[], contactId: string) {
  return entries
    .flatMap((entry) =>
      entry.lines
        .filter((line) => line.contactId === contactId)
        .map((line) => ({
          date: entry.entryDate,
          entryNo: entry.entryNo,
          description: line.description,
          debit: line.debitAmount,
          credit: line.creditAmount
        }))
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function cashBankMovements(payments: Payment[], accountId: string) {
  return payments
    .filter((payment) => payment.cashBankAccountId === accountId)
    .map((payment) => ({
      date: payment.date,
      type: payment.type,
      amount: payment.amount,
      memo: payment.memo,
      journalEntryId: payment.journalEntryId
    }));
}
