import type { Account } from "@furkan/shared";
import { nanoid } from "nanoid";

const now = () => new Date().toISOString();

export function createUniformChartOfAccounts(companyId: string): Account[] {
  const rows: Array<Omit<Account, "id" | "companyId" | "active" | "used" | "createdAt">> = [
    ["100", "Kasa", "asset", "debit"],
    ["102", "Bankalar", "asset", "debit"],
    ["120", "Alicilar", "asset", "debit"],
    ["153", "Ticari Mallar", "asset", "debit"],
    ["191", "Indirilecek KDV", "asset", "debit"],
    ["320", "Saticilar", "liability", "credit"],
    ["360", "Odenecek Vergi ve Fonlar", "liability", "credit"],
    ["391", "Hesaplanan KDV", "liability", "credit"],
    ["600", "Yurt Ici Satislar", "revenue", "credit"],
    ["621", "Satilan Ticari Mallar Maliyeti", "expense", "debit"],
    ["770", "Genel Yonetim Giderleri", "expense", "debit"]
  ].map(([code, name, type, normalBalance]) => ({
    code,
    name,
    type,
    normalBalance
  })) as Array<Omit<Account, "id" | "companyId" | "active" | "used" | "createdAt">>;

  return rows.map((row) => ({
    id: nanoid(),
    companyId,
    ...row,
    active: true,
    used: false,
    createdAt: now()
  }));
}

export function validateAccountCode(code: string, accounts: Account[]): void {
  if (!/^[0-9]{3}(\.[0-9A-Za-z-]+)*$/.test(code)) {
    throw new Error("Hesap kodu tek duzen hiyerarsisine uygun degil.");
  }

  if (accounts.some((account) => account.code === code)) {
    throw new Error("Bu hesap kodu zaten var.");
  }

  const parentCode = code.includes(".") ? code.split(".").slice(0, -1).join(".") : undefined;
  if (parentCode && !accounts.some((account) => account.code === parentCode)) {
    throw new Error("Alt hesap eklemek icin ust hesap once tanimli olmalidir.");
  }
}

export function resolveAccountByCode(accounts: Account[], code: string): Account {
  const account = accounts.find((item) => item.code === code && item.active);
  if (!account) {
    throw new Error(`Aktif hesap bulunamadi: ${code}`);
  }
  return account;
}
