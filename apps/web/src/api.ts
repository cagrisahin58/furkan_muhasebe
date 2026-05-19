import type {
  Account,
  AuditLog,
  BackupJob,
  CashBankAccount,
  Company,
  Contact,
  FiscalPeriod,
  HealthSummary,
  Invoice,
  JournalEntry,
  ProductService,
  ReportEnvelope,
  TaxCode,
  TrialBalanceRow,
  User
} from "@furkan/shared";

export interface SetupStatus {
  setupComplete: boolean;
  companies: number;
  users: number;
}

export interface SafeUser extends Omit<User, "passwordHash" | "mfaSecret" | "recoveryCodeHashes"> {
  hasMfaSecret: boolean;
  recoveryCodesRemaining: number;
}

export interface Bootstrap {
  user: SafeUser;
  settings: {
    version: string;
    updateChannel: "stable" | "beta";
    telemetryOptIn: boolean;
    licenseStatus: "grace" | "active" | "expired";
    mfaRequired: boolean;
    backupTarget: "local" | "sftp" | "s3";
    tlsDomain: string;
  };
  companies: Company[];
  periods: FiscalPeriod[];
}

export interface Catalogs {
  accounts: Account[];
  contacts: Contact[];
  products: ProductService[];
  taxes: TaxCode[];
  cashBankAccounts: CashBankAccount[];
  invoices: Invoice[];
  journals: JournalEntry[];
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "content-type": "application/json",
      ...(init.headers ?? {})
    }
  });
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    const message = typeof payload === "object" && payload && "message" in payload ? String(payload.message) : "Istek basarisiz.";
    throw new Error(message);
  }
  return payload as T;
}

export const getSetupStatus = () => api<SetupStatus>("/setup/status");
export const getMe = () => api<SafeUser>("/auth/me");
export const getBootstrap = () => api<Bootstrap>("/bootstrap");
export const getHealth = () => api<HealthSummary>("/health");

export async function getCatalogs(companyId: string): Promise<Catalogs> {
  const [accounts, contacts, products, taxes, cashBankAccounts, invoices, journals] = await Promise.all([
    api<Account[]>(`/companies/${companyId}/accounts`),
    api<Contact[]>(`/companies/${companyId}/contacts`),
    api<ProductService[]>(`/companies/${companyId}/products`),
    api<TaxCode[]>(`/companies/${companyId}/tax-codes`),
    api<CashBankAccount[]>(`/companies/${companyId}/cash-bank-accounts`),
    api<Invoice[]>(`/companies/${companyId}/invoices`),
    api<JournalEntry[]>(`/companies/${companyId}/journal-entries`)
  ]);
  return { accounts, contacts, products, taxes, cashBankAccounts, invoices, journals };
}

export const getPeriods = (companyId: string) => api<FiscalPeriod[]>(`/companies/${companyId}/periods`);
export const getTrialBalance = (companyId: string) =>
  api<ReportEnvelope<TrialBalanceRow>>(`/reports/trial-balance?companyId=${companyId}`);
export const getVatReport = (companyId: string) => api<ReportEnvelope<Record<string, string>>>(`/reports/vat?companyId=${companyId}`);
export const getAuditLogs = (companyId: string) => api<AuditLog[]>(`/companies/${companyId}/audit-logs`);
export const verifyAudit = () => api<{ ok: boolean; brokenAt?: string }>("/audit-logs/verify");
export const getBackups = () => api<BackupJob[]>("/backups");

export function post<T>(path: string, body: unknown): Promise<T> {
  return api<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export function patch<T>(path: string, body: unknown): Promise<T> {
  return api<T>(path, { method: "PATCH", body: JSON.stringify(body) });
}
