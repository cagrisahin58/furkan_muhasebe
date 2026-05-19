import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import type { AppSettings, DatabaseState } from "@furkan/shared";

const now = () => new Date().toISOString();

export function createDefaultState(): DatabaseState {
  const settings: AppSettings = {
    setupComplete: false,
    instanceId: nanoid(),
    version: "0.1.0",
    updateChannel: "stable",
    telemetryOptIn: false,
    licenseId: "",
    licenseStatus: "grace",
    mfaRequired: false,
    backupSchedule: "0 2 * * *",
    backupTarget: "local",
    tlsDomain: "",
    supportTokens: []
  };

  return {
    settings,
    users: [],
    companies: [],
    fiscalPeriods: [],
    accounts: [],
    contacts: [],
    productServices: [],
    taxCodes: [],
    invoices: [],
    cashBankAccounts: [],
    payments: [],
    stockMovements: [],
    journalEntries: [],
    integrationEvents: [],
    auditLogs: [],
    backupJobs: []
  };
}

export class JsonStore {
  private state: DatabaseState = createDefaultState();
  private loaded = false;

  constructor(private readonly filePath: string) {}

  async load(): Promise<void> {
    if (this.loaded) return;
    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      this.state = JSON.parse(raw) as DatabaseState;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      await this.save();
    }
    this.loaded = true;
  }

  snapshot(): DatabaseState {
    return structuredClone(this.state);
  }

  async mutate<T>(fn: (state: DatabaseState) => T | Promise<T>): Promise<T> {
    await this.load();
    const result = await fn(this.state);
    await this.save();
    return result;
  }

  private async save(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, `${JSON.stringify(this.state, null, 2)}\n`, "utf8");
  }
}

export function defaultDataFile(): string {
  return path.resolve(process.env.DATA_FILE ?? "./data/furkan-dev.json");
}

export function currentFiscalYearRange(date = new Date()): { startDate: string; endDate: string; name: string } {
  const year = date.getFullYear();
  return {
    name: `${year}`,
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`
  };
}

export function defaultTaxCodes(companyId: string) {
  return [
    { code: "KDV0", name: "KDV %0", rate: "0.00" },
    { code: "KDV1", name: "KDV %1", rate: "1.00" },
    { code: "KDV10", name: "KDV %10", rate: "10.00" },
    { code: "KDV20", name: "KDV %20", rate: "20.00" }
  ].map((row) => ({
    id: nanoid(),
    companyId,
    ...row,
    version: "2026.1",
    validFrom: now().slice(0, 10),
    active: true
  }));
}
