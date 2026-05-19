export type UUID = string;
export type ISODate = string;
export type MoneyString = string;

export type UserRole =
  | "system_owner"
  | "company_admin"
  | "accountant"
  | "sales"
  | "purchasing"
  | "cash_bank"
  | "auditor"
  | "readonly_customer";

export type Permission =
  | "setup:manage"
  | "company:manage"
  | "user:manage"
  | "account:manage"
  | "journal:post"
  | "journal:reverse"
  | "contact:manage"
  | "invoice:manage"
  | "payment:manage"
  | "stock:manage"
  | "report:view"
  | "report:export"
  | "audit:view"
  | "audit:export"
  | "backup:manage"
  | "ops:manage"
  | "edocument:manage"
  | "period:lock"
  | "support:token";

export interface User {
  id: UUID;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  companyIds: UUID[];
  mfaEnabled: boolean;
  mfaSecret?: string;
  recoveryCodeHashes: string[];
  failedLoginCount: number;
  lockedUntil?: string;
  sessions: UserSession[];
  createdAt: string;
}

export interface UserSession {
  id: UUID;
  userId: UUID;
  ip: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt?: string;
}

export interface Company {
  id: UUID;
  taxNumber: string;
  title: string;
  address: string;
  taxOffice: string;
  currency: string;
  fiscalYearStartMonth: number;
  createdAt: string;
}

export interface FiscalPeriod {
  id: UUID;
  companyId: UUID;
  name: string;
  startDate: ISODate;
  endDate: ISODate;
  locked: boolean;
  lockedBy?: UUID;
  lockedAt?: string;
}

export type AccountType =
  | "asset"
  | "liability"
  | "equity"
  | "revenue"
  | "expense"
  | "contra";

export interface Account {
  id: UUID;
  companyId: UUID;
  code: string;
  name: string;
  type: AccountType;
  normalBalance: "debit" | "credit";
  parentCode?: string;
  active: boolean;
  used: boolean;
  createdAt: string;
}

export type ContactType = "customer" | "supplier" | "personnel" | "other";

export interface Contact {
  id: UUID;
  companyId: UUID;
  type: ContactType;
  name: string;
  taxId: string;
  email?: string;
  dueDays: number;
  riskLimit: MoneyString;
  active: boolean;
  createdAt: string;
}

export interface ProductService {
  id: UUID;
  companyId: UUID;
  kind: "product" | "service";
  sku: string;
  name: string;
  unit: string;
  stockQuantity: MoneyString;
  criticalLevel: MoneyString;
  averageCost: MoneyString;
  salePrice: MoneyString;
  active: boolean;
  createdAt: string;
}

export interface TaxCode {
  id: UUID;
  companyId: UUID;
  code: string;
  name: string;
  rate: MoneyString;
  version: string;
  validFrom: ISODate;
  active: boolean;
}

export type JournalSourceType =
  | "manual"
  | "invoice"
  | "payment"
  | "opening"
  | "closing"
  | "correction"
  | "reversal";

export interface JournalLine {
  id: UUID;
  accountId: UUID;
  contactId?: UUID;
  debitAmount: MoneyString;
  creditAmount: MoneyString;
  currency: string;
  description: string;
}

export interface JournalEntry {
  id: UUID;
  companyId: UUID;
  fiscalPeriodId: UUID;
  entryNo: string;
  entryDate: ISODate;
  sourceType: JournalSourceType;
  sourceId?: UUID;
  status: "posted" | "reversed";
  memo: string;
  lines: JournalLine[];
  postedBy: UUID;
  postedAt: string;
  reversedEntryId?: UUID;
  createdAt: string;
}

export type InvoiceType = "sales" | "purchase" | "expense";
export type InvoiceStatus = "draft" | "approved" | "cancelled";
export type EDocumentStatus =
  | "not_required"
  | "draft"
  | "queued"
  | "sent"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "error";

export interface InvoiceLine {
  id: UUID;
  productServiceId?: UUID;
  description: string;
  quantity: MoneyString;
  unit: string;
  unitPrice: MoneyString;
  discountRate: MoneyString;
  taxCodeId: UUID;
  taxRate: MoneyString;
  netAmount: MoneyString;
  taxAmount: MoneyString;
  grossAmount: MoneyString;
}

export interface Invoice {
  id: UUID;
  companyId: UUID;
  contactId: UUID;
  type: InvoiceType;
  number: string;
  issueDate: ISODate;
  dueDate: ISODate;
  status: InvoiceStatus;
  lines: InvoiceLine[];
  subtotal: MoneyString;
  taxTotal: MoneyString;
  grandTotal: MoneyString;
  journalEntryId?: UUID;
  cancellationJournalEntryId?: UUID;
  eDocumentStatus: EDocumentStatus;
  eDocumentProvider?: string;
  createdBy: UUID;
  createdAt: string;
}

export interface CashBankAccount {
  id: UUID;
  companyId: UUID;
  kind: "cash" | "bank";
  name: string;
  currency: string;
  iban?: string;
  accountCode: string;
  active: boolean;
  createdAt: string;
}

export interface Payment {
  id: UUID;
  companyId: UUID;
  contactId: UUID;
  cashBankAccountId: UUID;
  type: "collection" | "payment" | "transfer" | "expense";
  amount: MoneyString;
  date: ISODate;
  memo: string;
  journalEntryId: UUID;
  createdBy: UUID;
  createdAt: string;
}

export interface StockMovement {
  id: UUID;
  companyId: UUID;
  productServiceId: UUID;
  sourceType: "invoice" | "manual";
  sourceId: UUID;
  quantityChange: MoneyString;
  unitCost: MoneyString;
  createdAt: string;
}

export interface IntegrationEvent {
  id: UUID;
  companyId: UUID;
  provider: string;
  resourceType: "invoice";
  resourceId: UUID;
  action: string;
  status: "queued" | "success" | "failed";
  message: string;
  payloadSummary: Record<string, unknown>;
  createdAt: string;
}

export interface AuditLog {
  id: UUID;
  companyId?: UUID;
  actorUserId?: UUID;
  action: string;
  resourceType: string;
  resourceId?: UUID;
  beforeSummary?: Record<string, unknown>;
  afterSummary?: Record<string, unknown>;
  requestId: string;
  ip: string;
  userAgent: string;
  previousHash: string;
  currentHash: string;
  createdAt: string;
}

export interface BackupJob {
  id: UUID;
  status: "queued" | "running" | "success" | "failed";
  target: "local" | "sftp" | "s3";
  encrypted: boolean;
  manifestPath?: string;
  checksum?: string;
  message: string;
  createdBy?: UUID;
  createdAt: string;
  finishedAt?: string;
}

export interface AppSettings {
  setupComplete: boolean;
  instanceId: UUID;
  version: string;
  updateChannel: "stable" | "beta";
  telemetryOptIn: boolean;
  licenseId: string;
  licenseStatus: "grace" | "active" | "expired";
  mfaRequired: boolean;
  backupSchedule: string;
  backupTarget: "local" | "sftp" | "s3";
  tlsDomain: string;
  supportTokens: SupportToken[];
}

export interface SupportToken {
  id: UUID;
  scope: string[];
  reason: string;
  expiresAt: string;
  createdBy: UUID;
  createdAt: string;
  revokedAt?: string;
}

export interface DatabaseState {
  settings: AppSettings;
  users: User[];
  companies: Company[];
  fiscalPeriods: FiscalPeriod[];
  accounts: Account[];
  contacts: Contact[];
  productServices: ProductService[];
  taxCodes: TaxCode[];
  invoices: Invoice[];
  cashBankAccounts: CashBankAccount[];
  payments: Payment[];
  stockMovements: StockMovement[];
  journalEntries: JournalEntry[];
  integrationEvents: IntegrationEvent[];
  auditLogs: AuditLog[];
  backupJobs: BackupJob[];
}

export interface ApiErrorShape {
  error: string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export interface TrialBalanceRow {
  accountId: UUID;
  code: string;
  name: string;
  debit: MoneyString;
  credit: MoneyString;
  balanceDebit: MoneyString;
  balanceCredit: MoneyString;
}

export interface ReportEnvelope<T> {
  rows: T[];
  totals: Record<string, MoneyString>;
  generatedAt: string;
}

export interface HealthSummary {
  app: "ok" | "degraded";
  db: "ok" | "degraded";
  queue: "ok" | "degraded";
  disk: "ok" | "warn" | "critical";
  backup: "ok" | "warn" | "critical";
  tls: "ok" | "warn";
  version: string;
  instanceId: UUID;
  licenseStatus: AppSettings["licenseStatus"];
  backupFreshnessHours?: number;
}
