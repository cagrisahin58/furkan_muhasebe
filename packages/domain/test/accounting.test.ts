import { describe, expect, it } from "vitest";
import type { FiscalPeriod, JournalLine } from "@furkan/shared";
import {
  createAuditHash,
  createInvoice,
  createJournalEntry,
  createUniformChartOfAccounts,
  invoiceToJournalLines,
  validateJournalLines,
  verifyAuditChain
} from "@furkan/domain";

const period: FiscalPeriod = {
  id: "period-1",
  companyId: "company-1",
  name: "2026",
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  locked: false
};

describe("accounting invariants", () => {
  it("rejects unbalanced journal entries", () => {
    const lines: JournalLine[] = [
      { id: "1", accountId: "100", debitAmount: "100.00", creditAmount: "0.00", currency: "TRY", description: "borc" },
      { id: "2", accountId: "600", debitAmount: "0.00", creditAmount: "90.00", currency: "TRY", description: "alacak" }
    ];
    expect(() => validateJournalLines(lines)).toThrow(/dengeli degil/);
  });

  it("creates balanced sales invoice journal lines", () => {
    const accounts = createUniformChartOfAccounts("company-1");
    const invoice = createInvoice({
      companyId: "company-1",
      contactId: "contact-1",
      type: "sales",
      number: "SF-2026-000001",
      issueDate: "2026-05-14",
      dueDate: "2026-06-13",
      createdBy: "user-1",
      lines: [
        {
          id: "line-1",
          description: "Hizmet",
          quantity: "1.0000",
          unit: "ADET",
          unitPrice: "1000.00",
          discountRate: "0.00",
          taxCodeId: "tax-20",
          taxRate: "20.00",
          netAmount: "1000.00",
          taxAmount: "200.00",
          grossAmount: "1200.00"
        }
      ]
    });
    const entry = createJournalEntry({
      companyId: "company-1",
      fiscalPeriod: period,
      entryNo: "YEV-000001",
      entryDate: "2026-05-14",
      sourceType: "invoice",
      sourceId: invoice.id,
      memo: "Fatura",
      lines: invoiceToJournalLines(invoice, accounts),
      postedBy: "user-1",
      currency: "TRY"
    });
    expect(entry.lines.reduce((sum, line) => sum + Number(line.debitAmount), 0)).toBe(1200);
    expect(entry.lines.reduce((sum, line) => sum + Number(line.creditAmount), 0)).toBe(1200);
  });

  it("blocks posting into locked periods", () => {
    expect(() =>
      createJournalEntry({
        companyId: "company-1",
        fiscalPeriod: { ...period, locked: true },
        entryNo: "YEV-000002",
        entryDate: "2026-05-14",
        sourceType: "manual",
        memo: "Kilitli",
        lines: [
          { accountId: "100", debitAmount: "10.00", creditAmount: "0.00", description: "borc" },
          { accountId: "600", debitAmount: "0.00", creditAmount: "10.00", description: "alacak" }
        ],
        postedBy: "user-1",
        currency: "TRY"
      })
    ).toThrow(/kilitli/);
  });

  it("verifies audit hash chain", () => {
    const firstBase = {
      id: "audit-1",
      action: "setup.complete",
      resourceType: "instance",
      requestId: "req-1",
      ip: "127.0.0.1",
      userAgent: "vitest",
      previousHash: "GENESIS",
      createdAt: "2026-05-14T00:00:00.000Z"
    };
    const first = { ...firstBase, currentHash: createAuditHash(firstBase) };
    const secondBase = {
      id: "audit-2",
      action: "journal.post",
      resourceType: "journal_entry",
      requestId: "req-2",
      ip: "127.0.0.1",
      userAgent: "vitest",
      previousHash: first.currentHash,
      createdAt: "2026-05-14T00:01:00.000Z"
    };
    const second = { ...secondBase, currentHash: createAuditHash(secondBase) };
    expect(verifyAuditChain([first, second])).toEqual({ ok: true });
  });
});
