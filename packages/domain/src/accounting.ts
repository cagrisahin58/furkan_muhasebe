import type { Account, FiscalPeriod, JournalEntry, JournalLine, TrialBalanceRow } from "@furkan/shared";
import { nanoid } from "nanoid";
import { add, decimal, eqMoney, isPositive, isZero, money } from "./money.js";

const now = () => new Date().toISOString();

export function validateJournalLines(lines: JournalLine[]): void {
  if (lines.length < 2) {
    throw new Error("Yevmiye fisi en az iki satir icermelidir.");
  }

  for (const line of lines) {
    const hasDebit = isPositive(line.debitAmount);
    const hasCredit = isPositive(line.creditAmount);
    if (hasDebit === hasCredit) {
      throw new Error("Her satir yalniz borc veya yalniz alacak tasimalidir.");
    }
  }

  const debitTotal = add(lines.map((line) => line.debitAmount));
  const creditTotal = add(lines.map((line) => line.creditAmount));
  if (!eqMoney(debitTotal, creditTotal)) {
    throw new Error(`Yevmiye fisi dengeli degil. Borc=${debitTotal}, Alacak=${creditTotal}`);
  }
}

export function assertPeriodOpen(period: FiscalPeriod, entryDate: string): void {
  if (period.locked) {
    throw new Error("Mali donem kilitli oldugu icin kayit girilemez.");
  }
  if (entryDate < period.startDate || entryDate > period.endDate) {
    throw new Error("Fis tarihi secili mali donem araliginda degil.");
  }
}

export function createJournalEntry(input: {
  companyId: string;
  fiscalPeriod: FiscalPeriod;
  entryNo: string;
  entryDate: string;
  sourceType: JournalEntry["sourceType"];
  sourceId?: string;
  memo: string;
  lines: Array<Omit<JournalLine, "id" | "currency"> & { currency?: string }>;
  postedBy: string;
  currency: string;
}): JournalEntry {
  assertPeriodOpen(input.fiscalPeriod, input.entryDate);
  const lines: JournalLine[] = input.lines.map((line) => ({
    id: nanoid(),
    accountId: line.accountId,
    contactId: line.contactId,
    debitAmount: money(line.debitAmount),
    creditAmount: money(line.creditAmount),
    currency: line.currency ?? input.currency,
    description: line.description
  }));
  validateJournalLines(lines);

  return {
    id: nanoid(),
    companyId: input.companyId,
    fiscalPeriodId: input.fiscalPeriod.id,
    entryNo: input.entryNo,
    entryDate: input.entryDate,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    status: "posted",
    memo: input.memo,
    lines,
    postedBy: input.postedBy,
    postedAt: now(),
    createdAt: now()
  };
}

export function createReversalEntry(original: JournalEntry, input: {
  fiscalPeriod: FiscalPeriod;
  entryNo: string;
  postedBy: string;
  memo?: string;
}): JournalEntry {
  if (original.status !== "posted") {
    throw new Error("Yalniz onayli fis ters kayitla duzeltilebilir.");
  }
  const reversed = createJournalEntry({
    companyId: original.companyId,
    fiscalPeriod: input.fiscalPeriod,
    entryNo: input.entryNo,
    entryDate: new Date().toISOString().slice(0, 10),
    sourceType: "reversal",
    sourceId: original.id,
    memo: input.memo ?? `Ters kayit: ${original.entryNo}`,
    lines: original.lines.map((line) => ({
      accountId: line.accountId,
      contactId: line.contactId,
      debitAmount: line.creditAmount,
      creditAmount: line.debitAmount,
      currency: line.currency,
      description: `Ters kayit - ${line.description}`
    })),
    postedBy: input.postedBy,
    currency: original.lines[0]?.currency ?? "TRY"
  });
  return {
    ...reversed,
    reversedEntryId: original.id
  };
}

export function trialBalance(accounts: Account[], entries: JournalEntry[], filters: {
  companyId: string;
  from?: string;
  to?: string;
  accountCode?: string;
}): TrialBalanceRow[] {
  const relevantEntries = entries.filter((entry) => {
    if (entry.companyId !== filters.companyId || entry.status !== "posted") return false;
    if (filters.from && entry.entryDate < filters.from) return false;
    if (filters.to && entry.entryDate > filters.to) return false;
    return true;
  });

  return accounts
    .filter((account) => {
      if (account.companyId !== filters.companyId) return false;
      if (filters.accountCode && !account.code.startsWith(filters.accountCode)) return false;
      return true;
    })
    .map((account) => {
      const lines = relevantEntries.flatMap((entry) => entry.lines).filter((line) => line.accountId === account.id);
      const debit = add(lines.map((line) => line.debitAmount));
      const credit = add(lines.map((line) => line.creditAmount));
      const balance = decimal(debit).minus(decimal(credit));
      return {
        accountId: account.id,
        code: account.code,
        name: account.name,
        debit,
        credit,
        balanceDebit: balance.greaterThan(0) ? money(balance) : money(0),
        balanceCredit: balance.lessThan(0) ? money(balance.abs()) : money(0)
      };
    })
    .filter((row) => !isZero(row.debit) || !isZero(row.credit));
}

export function nextEntryNo(entries: JournalEntry[], companyId: string): string {
  const number = entries.filter((entry) => entry.companyId === companyId).length + 1;
  return `YEV-${String(number).padStart(6, "0")}`;
}
