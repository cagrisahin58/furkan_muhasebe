import crypto from "node:crypto";
import type { AuditLog } from "@furkan/shared";

export function canonicalize(value: unknown): string {
  return JSON.stringify(value, Object.keys(value as Record<string, unknown>).sort());
}

export function createAuditHash(input: Omit<AuditLog, "currentHash">): string {
  const payload = {
    id: input.id,
    companyId: input.companyId,
    actorUserId: input.actorUserId,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    beforeSummary: input.beforeSummary,
    afterSummary: input.afterSummary,
    requestId: input.requestId,
    ip: input.ip,
    userAgent: input.userAgent,
    previousHash: input.previousHash,
    createdAt: input.createdAt
  };
  return crypto.createHash("sha256").update(canonicalize(payload)).digest("hex");
}

export function verifyAuditChain(logs: AuditLog[]): { ok: boolean; brokenAt?: string } {
  let previousHash = "GENESIS";
  for (const log of logs) {
    if (log.previousHash !== previousHash) {
      return { ok: false, brokenAt: log.id };
    }
    const expected = createAuditHash({ ...log, previousHash });
    if (expected !== log.currentHash) {
      return { ok: false, brokenAt: log.id };
    }
    previousHash = log.currentHash;
  }
  return { ok: true };
}
