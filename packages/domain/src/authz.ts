import type { Permission, User, UserRole } from "@furkan/shared";

export const rolePermissions: Record<UserRole, Permission[]> = {
  system_owner: [
    "setup:manage",
    "company:manage",
    "user:manage",
    "account:manage",
    "journal:post",
    "journal:reverse",
    "contact:manage",
    "invoice:manage",
    "payment:manage",
    "stock:manage",
    "report:view",
    "report:export",
    "audit:view",
    "audit:export",
    "backup:manage",
    "ops:manage",
    "edocument:manage",
    "period:lock",
    "support:token"
  ],
  company_admin: [
    "company:manage",
    "user:manage",
    "account:manage",
    "journal:post",
    "journal:reverse",
    "contact:manage",
    "invoice:manage",
    "payment:manage",
    "stock:manage",
    "report:view",
    "report:export",
    "audit:view",
    "backup:manage",
    "edocument:manage",
    "period:lock",
    "support:token"
  ],
  accountant: [
    "account:manage",
    "journal:post",
    "journal:reverse",
    "contact:manage",
    "invoice:manage",
    "payment:manage",
    "stock:manage",
    "report:view",
    "report:export",
    "audit:view",
    "edocument:manage",
    "period:lock"
  ],
  sales: ["contact:manage", "invoice:manage", "report:view", "edocument:manage"],
  purchasing: ["contact:manage", "invoice:manage", "stock:manage", "report:view", "edocument:manage"],
  cash_bank: ["payment:manage", "report:view"],
  auditor: ["report:view", "report:export", "audit:view", "audit:export"],
  readonly_customer: ["report:view"]
};

export function hasPermission(user: User, permission: Permission): boolean {
  return rolePermissions[user.role].includes(permission);
}

export function assertPermission(user: User, permission: Permission): void {
  if (!hasPermission(user, permission)) {
    throw new Error(`Yetki gerekli: ${permission}`);
  }
}

export function assertCompanyAccess(user: User, companyId: string): void {
  if (user.role === "system_owner") return;
  if (!user.companyIds.includes(companyId)) {
    throw new Error("Bu sirket icin erisim yetkisi yok.");
  }
}
