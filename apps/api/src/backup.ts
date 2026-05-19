import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import type { BackupJob, DatabaseState } from "@furkan/shared";
import { verifyAuditChain, trialBalance, trialBalanceTotals } from "@furkan/domain";

export async function createEncryptedBackup(state: DatabaseState, createdBy?: string): Promise<BackupJob> {
  const id = nanoid();
  const backupDir = path.resolve("./backups");
  await fs.mkdir(backupDir, { recursive: true });
  const json = Buffer.from(JSON.stringify(state, null, 2), "utf8");
  const key = deriveBackupKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(json), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, tag, encrypted]);
  const checksum = crypto.createHash("sha256").update(payload).digest("hex");
  const manifest = {
    id,
    version: state.settings.version,
    instanceId: state.settings.instanceId,
    createdAt: new Date().toISOString(),
    encrypted: true,
    algorithm: "aes-256-gcm",
    checksum,
    contains: {
      companies: state.companies.length,
      journalEntries: state.journalEntries.length,
      invoices: state.invoices.length,
      auditLogs: state.auditLogs.length
    }
  };
  const encryptedPath = path.join(backupDir, `${id}.json.enc`);
  const manifestPath = path.join(backupDir, `${id}.manifest.json`);
  await fs.writeFile(encryptedPath, payload);
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return {
    id,
    status: "success",
    target: "local",
    encrypted: true,
    manifestPath,
    checksum,
    message: "Sifreli yedek olusturuldu.",
    createdBy,
    createdAt: manifest.createdAt,
    finishedAt: new Date().toISOString()
  };
}

export async function restoreDryRun(manifestPath: string): Promise<{
  ok: boolean;
  audit: ReturnType<typeof verifyAuditChain>;
  trialBalances: Array<{ companyId: string; balanced: boolean; debit: string; credit: string }>;
}> {
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8")) as { id: string; checksum: string };
  const encryptedPath = path.join(path.dirname(manifestPath), `${manifest.id}.json.enc`);
  const payload = await fs.readFile(encryptedPath);
  const checksum = crypto.createHash("sha256").update(payload).digest("hex");
  if (checksum !== manifest.checksum) {
    throw new Error("Backup checksum dogrulanamadi.");
  }
  const state = decryptBackup(payload);
  const audit = verifyAuditChain(state.auditLogs);
  const trialBalances = state.companies.map((company) => {
    const rows = trialBalance(state.accounts, state.journalEntries, { companyId: company.id });
    const totals = trialBalanceTotals(rows);
    return {
      companyId: company.id,
      balanced: totals.debit === totals.credit,
      debit: totals.debit ?? "0.00",
      credit: totals.credit ?? "0.00"
    };
  });
  return {
    ok: audit.ok && trialBalances.every((row) => row.balanced),
    audit,
    trialBalances
  };
}

function decryptBackup(payload: Buffer): DatabaseState {
  const key = deriveBackupKey();
  const iv = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const clear = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return JSON.parse(clear.toString("utf8")) as DatabaseState;
}

function deriveBackupKey(): Buffer {
  const raw = process.env.BACKUP_ENCRYPTION_KEY ?? "dev-backup-key-change-before-production";
  if (process.env.NODE_ENV === "production" && raw.includes("change")) {
    throw new Error("BACKUP_ENCRYPTION_KEY production icin guvenli degil.");
  }
  return crypto.createHash("sha256").update(raw).digest();
}
