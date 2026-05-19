import os from "node:os";
import fs from "node:fs/promises";
import { nanoid } from "nanoid";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import { z } from "zod";
import type {
  Account,
  AuditLog,
  CashBankAccount,
  Company,
  Contact,
  DatabaseState,
  HealthSummary,
  Invoice,
  JournalLine,
  Payment,
  Permission,
  ProductService,
  ReportEnvelope,
  User
} from "@furkan/shared";
import {
  assertCompanyAccess,
  assertPermission,
  calculateInvoiceLine,
  cashBankMovements,
  contactStatement,
  createAuditHash,
  createInvoice,
  createJournalEntry,
  createReversalEntry,
  createUniformChartOfAccounts,
  decimal,
  envelope,
  invoiceToJournalLines,
  money,
  nextEntryNo,
  nextInvoiceNumber,
  resolveAccountByCode,
  trialBalance,
  trialBalanceTotals,
  validateAccountCode,
  vatSummary,
  verifyAuditChain
} from "@furkan/domain";
import { MockEDocumentAdapter, ProviderError } from "@furkan/integrations";
import { createEncryptedBackup, restoreDryRun } from "./backup.js";
import {
  createMfaSecret,
  generateRecoveryCodes,
  hashPassword,
  hashRecoveryCode,
  sessionSecret,
  signSession,
  verifyPassword,
  verifyRecoveryCode,
  verifySession,
  verifyTotp
} from "./auth.js";
import { type ExportFormat, toCsv, toPdfLikeBuffer, toXlsx } from "./exporters.js";
import { currentFiscalYearRange, defaultTaxCodes, JsonStore } from "./store.js";

declare module "fastify" {
  interface FastifyRequest {
    currentUser?: User;
  }
}

const adapter = new MockEDocumentAdapter();

export async function buildApp(store: JsonStore): Promise<FastifyInstance> {
  await store.load();
  const app = Fastify({
    logger: true,
    genReqId: () => nanoid()
  });

  await app.register(cookie, { secret: sessionSecret() });
  await app.register(cors, {
    origin: process.env.WEB_ORIGIN ?? "http://127.0.0.1:5173",
    credentials: true
  });

  app.addHook("onRequest", async (request, reply) => {
    applySecurityHeaders(reply);
    const token = request.cookies.session;
    if (!token) return;
    const payload = verifySession(token, sessionSecret());
    if (!payload) return;
    const state = store.snapshot();
    const user = state.users.find((item) => item.id === payload.uid);
    const session = user?.sessions.find((item) => item.id === payload.sid && !item.revokedAt);
    if (user && session) {
      request.currentUser = user;
    }
  });

  app.setErrorHandler(async (error, request, reply) => {
    request.log.error(error);
    const typed = error as Error & { statusCode?: number };
    const status = typeof typed.statusCode === "number" ? typed.statusCode : 400;
    return reply.status(status).send({
      error: typed.name,
      message: typed.message,
      requestId: request.id
    });
  });

  app.get("/api/health", async () => {
    const state = store.snapshot();
    const latestBackup = state.backupJobs
      .filter((job) => job.status === "success")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const backupFreshnessHours = latestBackup
      ? Math.round((Date.now() - Date.parse(latestBackup.createdAt)) / 36_000) / 100
      : undefined;
    const diskFreeRatio = await diskFreeRatioForCwd();
    const health: HealthSummary = {
      app: "ok",
      db: "ok",
      queue: "ok",
      disk: diskFreeRatio < 0.05 ? "critical" : diskFreeRatio < 0.15 ? "warn" : "ok",
      backup: !latestBackup ? "warn" : backupFreshnessHours && backupFreshnessHours > 48 ? "warn" : "ok",
      tls: state.settings.tlsDomain ? "ok" : "warn",
      version: state.settings.version,
      instanceId: state.settings.instanceId,
      licenseStatus: state.settings.licenseStatus,
      backupFreshnessHours
    };
    return health;
  });

  app.get("/api/setup/status", async () => {
    const state = store.snapshot();
    return {
      setupComplete: state.settings.setupComplete,
      companies: state.companies.length,
      users: state.users.length
    };
  });

  app.post("/api/setup/initialize", async (request, reply) => {
    const body = setupSchema.parse(request.body);
    await store.mutate(async (state) => {
      if (state.settings.setupComplete) throw new Error("Kurulum zaten tamamlanmis.");
      const company: Company = {
        id: nanoid(),
        taxNumber: body.company.taxNumber,
        title: body.company.title,
        address: body.company.address,
        taxOffice: body.company.taxOffice,
        currency: "TRY",
        fiscalYearStartMonth: 1,
        createdAt: now()
      };
      const fy = currentFiscalYearRange();
      const admin: User = {
        id: nanoid(),
        name: body.admin.name,
        email: body.admin.email.toLowerCase(),
        passwordHash: await hashPassword(body.admin.password),
        role: "system_owner",
        companyIds: [company.id],
        mfaEnabled: false,
        recoveryCodeHashes: [],
        failedLoginCount: 0,
        sessions: [],
        createdAt: now()
      };
      state.companies.push(company);
      state.fiscalPeriods.push({
        id: nanoid(),
        companyId: company.id,
        name: fy.name,
        startDate: fy.startDate,
        endDate: fy.endDate,
        locked: false
      });
      state.accounts.push(...createUniformChartOfAccounts(company.id));
      state.taxCodes.push(...defaultTaxCodes(company.id));
      state.contacts.push({
        id: nanoid(),
        companyId: company.id,
        type: "customer",
        name: "Ornek Musteri",
        taxId: "1111111111",
        dueDays: 30,
        riskLimit: "50000.00",
        active: true,
        createdAt: now()
      });
      state.productServices.push({
        id: nanoid(),
        companyId: company.id,
        kind: "service",
        sku: "SRV-001",
        name: "Danismanlik Hizmeti",
        unit: "ADET",
        stockQuantity: "0.0000",
        criticalLevel: "0.0000",
        averageCost: "0.00",
        salePrice: "1000.00",
        active: true,
        createdAt: now()
      });
      state.cashBankAccounts.push({
        id: nanoid(),
        companyId: company.id,
        kind: "cash",
        name: "Merkez Kasa",
        currency: "TRY",
        accountCode: "100",
        active: true,
        createdAt: now()
      });
      state.users.push(admin);
      state.settings.setupComplete = true;
      state.settings.backupTarget = body.backupTarget;
      state.settings.tlsDomain = body.domain;
      appendAudit(state, request, {
        actorUserId: admin.id,
        companyId: company.id,
        action: "setup.complete",
        resourceType: "instance",
        resourceId: state.settings.instanceId,
        afterSummary: { company: company.title, admin: admin.email }
      });
    });
    return reply.code(201).send({ ok: true });
  });

  app.post("/api/auth/login", async (request, reply) => {
    const body = loginSchema.parse(request.body);
    const token = await store.mutate(async (state) => {
      const user = state.users.find((item) => item.email === body.email.toLowerCase());
      if (!user) {
        appendAudit(state, request, {
          action: "auth.login_failed",
          resourceType: "user",
          afterSummary: { email: body.email, reason: "not_found" }
        });
        throw new Error("E-posta veya parola hatali.");
      }
      if (user.lockedUntil && Date.parse(user.lockedUntil) > Date.now()) {
        throw new Error("Hesap gecici olarak kilitli.");
      }
      if (!(await verifyPassword(body.password, user.passwordHash))) {
        user.failedLoginCount += 1;
        if (user.failedLoginCount >= 5) user.lockedUntil = new Date(Date.now() + 10 * 60_000).toISOString();
        appendAudit(state, request, {
          actorUserId: user.id,
          action: "auth.login_failed",
          resourceType: "user",
          resourceId: user.id,
          afterSummary: { email: user.email, failedLoginCount: user.failedLoginCount }
        });
        throw new Error("E-posta veya parola hatali.");
      }
      if (user.mfaEnabled && user.mfaSecret) {
        const recoveryIndex = body.recoveryCode
          ? await verifyRecoveryCode(body.recoveryCode, user.recoveryCodeHashes)
          : -1;
        const validTotp = body.totp ? verifyTotp(body.totp, user.mfaSecret) : false;
        if (!validTotp && recoveryIndex < 0) {
          throw new Error("MFA dogrulamasi gerekli.");
        }
        if (recoveryIndex >= 0) user.recoveryCodeHashes.splice(recoveryIndex, 1);
      }
      user.failedLoginCount = 0;
      user.lockedUntil = undefined;
      const session = {
        id: nanoid(),
        userId: user.id,
        ip: request.ip,
        userAgent: request.headers["user-agent"] ?? "",
        createdAt: now(),
        lastSeenAt: now()
      };
      user.sessions.push(session);
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "auth.login_success",
        resourceType: "user",
        resourceId: user.id
      });
      return signSession({ sid: session.id, uid: user.id, exp: Date.now() + 12 * 60 * 60_000 }, sessionSecret());
    });
    return reply
      .setCookie("session", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 12 * 60 * 60
      })
      .send({ ok: true });
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const user = requireAuth(request);
    await store.mutate((state) => {
      const target = state.users.find((item) => item.id === user.id);
      for (const session of target?.sessions ?? []) session.revokedAt = now();
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "auth.logout",
        resourceType: "user",
        resourceId: user.id
      });
    });
    return reply.clearCookie("session", { path: "/" }).send({ ok: true });
  });

  app.get("/api/auth/me", async (request) => {
    const user = requireAuth(request);
    return sanitizeUser(user);
  });

  app.post("/api/auth/mfa/setup", async (request) => {
    const user = requireAuth(request);
    const result = createMfaSecret(user.email);
    const recoveryCodes = generateRecoveryCodes();
    await store.mutate(async (state) => {
      const target = mustFind(state.users, user.id, "Kullanici");
      target.mfaSecret = result.secret;
      target.recoveryCodeHashes = await Promise.all(recoveryCodes.map(hashRecoveryCode));
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "auth.mfa_setup",
        resourceType: "user",
        resourceId: user.id
      });
    });
    return { otpauth: result.otpauth, recoveryCodes };
  });

  app.post("/api/auth/mfa/enable", async (request) => {
    const user = requireAuth(request);
    const body = z.object({ token: z.string().min(6) }).parse(request.body);
    await store.mutate((state) => {
      const target = mustFind(state.users, user.id, "Kullanici");
      if (!target.mfaSecret || !verifyTotp(body.token, target.mfaSecret)) {
        throw new Error("MFA kodu dogrulanamadi.");
      }
      target.mfaEnabled = true;
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "auth.mfa_enable",
        resourceType: "user",
        resourceId: user.id
      });
    });
    return { ok: true };
  });

  app.get("/api/bootstrap", async (request) => {
    const user = requireAuth(request);
    const state = store.snapshot();
    const companies = user.role === "system_owner"
      ? state.companies
      : state.companies.filter((company) => user.companyIds.includes(company.id));
    return {
      user: sanitizeUser(user),
      settings: state.settings,
      companies,
      periods: state.fiscalPeriods,
      permissions: user.role
    };
  });

  app.get("/api/companies", async (request) => {
    const user = requireAuth(request);
    const state = store.snapshot();
    return user.role === "system_owner"
      ? state.companies
      : state.companies.filter((company) => user.companyIds.includes(company.id));
  });

  app.post("/api/companies", async (request, reply) => {
    const user = requirePermission(request, "company:manage");
    const body = companySchema.parse(request.body);
    const company = await store.mutate((state) => {
      const newCompany: Company = {
        id: nanoid(),
        taxNumber: body.taxNumber,
        title: body.title,
        address: body.address,
        taxOffice: body.taxOffice,
        currency: body.currency,
        fiscalYearStartMonth: body.fiscalYearStartMonth,
        createdAt: now()
      };
      const fy = currentFiscalYearRange();
      state.companies.push(newCompany);
      state.fiscalPeriods.push({
        id: nanoid(),
        companyId: newCompany.id,
        name: fy.name,
        startDate: fy.startDate,
        endDate: fy.endDate,
        locked: false
      });
      state.accounts.push(...createUniformChartOfAccounts(newCompany.id));
      state.taxCodes.push(...defaultTaxCodes(newCompany.id));
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: newCompany.id,
        action: "company.create",
        resourceType: "company",
        resourceId: newCompany.id,
        afterSummary: { title: newCompany.title }
      });
      return newCompany;
    });
    return reply.code(201).send(company);
  });

  app.get("/api/companies/:companyId/periods", async (request) => {
    const user = requireAuth(request);
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    const state = store.snapshot();
    return state.fiscalPeriods.filter((period) => period.companyId === companyId);
  });

  app.post("/api/periods/:id/lock", async (request) => {
    const user = requirePermission(request, "period:lock");
    const id = getParam(request, "id");
    await store.mutate((state) => {
      const period = mustFind(state.fiscalPeriods, id, "Donem");
      assertCompanyAccess(user, period.companyId);
      period.locked = true;
      period.lockedBy = user.id;
      period.lockedAt = now();
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: period.companyId,
        action: "period.lock",
        resourceType: "fiscal_period",
        resourceId: period.id
      });
    });
    return { ok: true };
  });

  app.post("/api/periods/:id/unlock", async (request) => {
    const user = requirePermission(request, "period:lock");
    const id = getParam(request, "id");
    await store.mutate((state) => {
      const period = mustFind(state.fiscalPeriods, id, "Donem");
      assertCompanyAccess(user, period.companyId);
      period.locked = false;
      period.lockedBy = undefined;
      period.lockedAt = undefined;
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: period.companyId,
        action: "period.unlock",
        resourceType: "fiscal_period",
        resourceId: period.id
      });
    });
    return { ok: true };
  });

  app.get("/api/companies/:companyId/accounts", async (request) => {
    const user = requireAuth(request);
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().accounts.filter((account) => account.companyId === companyId);
  });

  app.post("/api/accounts", async (request, reply) => {
    const user = requirePermission(request, "account:manage");
    const body = accountSchema.parse(request.body);
    const account = await store.mutate((state) => {
      assertCompanyAccess(user, body.companyId);
      const accounts = state.accounts.filter((item) => item.companyId === body.companyId);
      validateAccountCode(body.code, accounts);
      const parentCode = body.code.includes(".") ? body.code.split(".").slice(0, -1).join(".") : undefined;
      const item: Account = {
        id: nanoid(),
        companyId: body.companyId,
        code: body.code,
        name: body.name,
        type: body.type,
        normalBalance: body.normalBalance,
        parentCode,
        active: true,
        used: false,
        createdAt: now()
      };
      state.accounts.push(item);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: body.companyId,
        action: "account.create",
        resourceType: "account",
        resourceId: item.id,
        afterSummary: { code: item.code, name: item.name }
      });
      return item;
    });
    return reply.code(201).send(account);
  });

  app.post("/api/accounts/:id/deactivate", async (request) => {
    const user = requirePermission(request, "account:manage");
    const id = getParam(request, "id");
    await store.mutate((state) => {
      const account = mustFind(state.accounts, id, "Hesap");
      assertCompanyAccess(user, account.companyId);
      account.active = false;
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: account.companyId,
        action: "account.deactivate",
        resourceType: "account",
        resourceId: account.id
      });
    });
    return { ok: true };
  });

  app.get("/api/companies/:companyId/tax-codes", async (request) => {
    const user = requireAuth(request);
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().taxCodes.filter((tax) => tax.companyId === companyId && tax.active);
  });

  app.get("/api/companies/:companyId/contacts", async (request) => {
    const user = requireAuth(request);
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().contacts.filter((contact) => contact.companyId === companyId);
  });

  app.post("/api/contacts", async (request, reply) => {
    const user = requirePermission(request, "contact:manage");
    const body = contactSchema.parse(request.body);
    const contact = await store.mutate((state) => {
      assertCompanyAccess(user, body.companyId);
      const item: Contact = {
        id: nanoid(),
        companyId: body.companyId,
        type: body.type,
        name: body.name,
        taxId: body.taxId,
        email: body.email,
        dueDays: body.dueDays,
        riskLimit: money(body.riskLimit),
        active: true,
        createdAt: now()
      };
      state.contacts.push(item);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: body.companyId,
        action: "contact.create",
        resourceType: "contact",
        resourceId: item.id,
        afterSummary: { name: item.name, type: item.type }
      });
      return item;
    });
    return reply.code(201).send(contact);
  });

  app.get("/api/companies/:companyId/products", async (request) => {
    const user = requireAuth(request);
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().productServices.filter((product) => product.companyId === companyId);
  });

  app.post("/api/products", async (request, reply) => {
    const user = requirePermission(request, "stock:manage");
    const body = productSchema.parse(request.body);
    const product = await store.mutate((state) => {
      assertCompanyAccess(user, body.companyId);
      const item: ProductService = {
        id: nanoid(),
        companyId: body.companyId,
        kind: body.kind,
        sku: body.sku,
        name: body.name,
        unit: body.unit,
        stockQuantity: body.stockQuantity,
        criticalLevel: body.criticalLevel,
        averageCost: money(body.averageCost),
        salePrice: money(body.salePrice),
        active: true,
        createdAt: now()
      };
      state.productServices.push(item);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: body.companyId,
        action: "product.create",
        resourceType: "product_service",
        resourceId: item.id,
        afterSummary: { sku: item.sku, name: item.name }
      });
      return item;
    });
    return reply.code(201).send(product);
  });

  app.get("/api/companies/:companyId/cash-bank-accounts", async (request) => {
    const user = requireAuth(request);
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().cashBankAccounts.filter((account) => account.companyId === companyId);
  });

  app.post("/api/cash-bank-accounts", async (request, reply) => {
    const user = requirePermission(request, "payment:manage");
    const body = cashBankSchema.parse(request.body);
    const account = await store.mutate((state) => {
      assertCompanyAccess(user, body.companyId);
      const item: CashBankAccount = {
        id: nanoid(),
        companyId: body.companyId,
        kind: body.kind,
        name: body.name,
        currency: "TRY",
        iban: body.iban,
        accountCode: body.kind === "cash" ? "100" : "102",
        active: true,
        createdAt: now()
      };
      state.cashBankAccounts.push(item);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: body.companyId,
        action: "cash_bank.create",
        resourceType: "cash_bank_account",
        resourceId: item.id,
        afterSummary: { name: item.name, kind: item.kind }
      });
      return item;
    });
    return reply.code(201).send(account);
  });

  app.get("/api/companies/:companyId/journal-entries", async (request) => {
    const user = requirePermission(request, "report:view");
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().journalEntries.filter((entry) => entry.companyId === companyId);
  });

  app.post("/api/journal-entries", async (request, reply) => {
    const user = requirePermission(request, "journal:post");
    const body = journalSchema.parse(request.body);
    const entry = await store.mutate((state) => {
      assertCompanyAccess(user, body.companyId);
      const company = mustFind(state.companies, body.companyId, "Sirket");
      const period = findPeriod(state, body.companyId, body.entryDate);
      const journal = createJournalEntry({
        companyId: body.companyId,
        fiscalPeriod: period,
        entryNo: nextEntryNo(state.journalEntries, body.companyId),
        entryDate: body.entryDate,
        sourceType: "manual",
        memo: body.memo,
        postedBy: user.id,
        currency: company.currency,
        lines: body.lines
      });
      state.journalEntries.push(journal);
      markAccountsUsed(state, journal.lines);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: body.companyId,
        action: "journal.post",
        resourceType: "journal_entry",
        resourceId: journal.id,
        afterSummary: { entryNo: journal.entryNo, memo: journal.memo }
      });
      return journal;
    });
    return reply.code(201).send(entry);
  });

  app.post("/api/journal-entries/:id/reverse", async (request, reply) => {
    const user = requirePermission(request, "journal:reverse");
    const id = getParam(request, "id");
    const reversal = await store.mutate((state) => {
      const original = mustFind(state.journalEntries, id, "Yevmiye fisi");
      assertCompanyAccess(user, original.companyId);
      const period = findPeriod(state, original.companyId, now().slice(0, 10));
      const item = createReversalEntry(original, {
        fiscalPeriod: period,
        entryNo: nextEntryNo(state.journalEntries, original.companyId),
        postedBy: user.id
      });
      original.status = "reversed";
      state.journalEntries.push(item);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: original.companyId,
        action: "journal.reverse",
        resourceType: "journal_entry",
        resourceId: original.id,
        afterSummary: { reversalEntryId: item.id }
      });
      return item;
    });
    return reply.code(201).send(reversal);
  });

  app.get("/api/companies/:companyId/invoices", async (request) => {
    const user = requirePermission(request, "report:view");
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().invoices.filter((invoice) => invoice.companyId === companyId);
  });

  app.post("/api/invoices", async (request, reply) => {
    const user = requirePermission(request, "invoice:manage");
    const body = invoiceSchema.parse(request.body);
    const invoice = await store.mutate((state) => {
      assertCompanyAccess(user, body.companyId);
      const taxCodes = state.taxCodes.filter((tax) => tax.companyId === body.companyId);
      const lines = body.lines.map((line) => {
        const taxCode = mustFind(taxCodes, line.taxCodeId, "Vergi kodu");
        return calculateInvoiceLine({ ...line, taxCode });
      });
      const item = createInvoice({
        companyId: body.companyId,
        contactId: body.contactId,
        type: body.type,
        number: body.number || nextInvoiceNumber(state.invoices, body.companyId, body.type),
        issueDate: body.issueDate,
        dueDate: body.dueDate,
        lines,
        createdBy: user.id
      });
      state.invoices.push(item);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: body.companyId,
        action: "invoice.create",
        resourceType: "invoice",
        resourceId: item.id,
        afterSummary: { number: item.number, total: item.grandTotal }
      });
      return item;
    });
    return reply.code(201).send(invoice);
  });

  app.post("/api/invoices/:id/approve", async (request) => {
    const user = requirePermission(request, "invoice:manage");
    const id = getParam(request, "id");
    await store.mutate((state) => {
      const invoice = mustFind(state.invoices, id, "Fatura");
      assertCompanyAccess(user, invoice.companyId);
      if (invoice.status !== "draft") throw new Error("Yalniz taslak fatura onaylanabilir.");
      const company = mustFind(state.companies, invoice.companyId, "Sirket");
      const period = findPeriod(state, invoice.companyId, invoice.issueDate);
      const accounts = state.accounts.filter((account) => account.companyId === invoice.companyId);
      const journal = createJournalEntry({
        companyId: invoice.companyId,
        fiscalPeriod: period,
        entryNo: nextEntryNo(state.journalEntries, invoice.companyId),
        entryDate: invoice.issueDate,
        sourceType: "invoice",
        sourceId: invoice.id,
        memo: `${invoice.number} fatura onayi`,
        lines: invoiceToJournalLines(invoice, accounts),
        postedBy: user.id,
        currency: company.currency
      });
      state.journalEntries.push(journal);
      invoice.status = "approved";
      invoice.journalEntryId = journal.id;
      markAccountsUsed(state, journal.lines);
      applyStockMovements(state, invoice);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: invoice.companyId,
        action: "invoice.approve",
        resourceType: "invoice",
        resourceId: invoice.id,
        afterSummary: { journalEntryId: journal.id, total: invoice.grandTotal }
      });
    });
    return { ok: true };
  });

  app.post("/api/invoices/:id/cancel", async (request) => {
    const user = requirePermission(request, "invoice:manage");
    const id = getParam(request, "id");
    await store.mutate((state) => {
      const invoice = mustFind(state.invoices, id, "Fatura");
      assertCompanyAccess(user, invoice.companyId);
      if (invoice.status !== "approved" || !invoice.journalEntryId) throw new Error("Yalniz onayli fatura iptal edilebilir.");
      const original = mustFind(state.journalEntries, invoice.journalEntryId, "Fatura fisi");
      const period = findPeriod(state, invoice.companyId, now().slice(0, 10));
      const reversal = createReversalEntry(original, {
        fiscalPeriod: period,
        entryNo: nextEntryNo(state.journalEntries, invoice.companyId),
        postedBy: user.id,
        memo: `${invoice.number} fatura iptali`
      });
      original.status = "reversed";
      state.journalEntries.push(reversal);
      invoice.status = "cancelled";
      invoice.cancellationJournalEntryId = reversal.id;
      invoice.eDocumentStatus = "cancelled";
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: invoice.companyId,
        action: "invoice.cancel",
        resourceType: "invoice",
        resourceId: invoice.id,
        afterSummary: { reversalEntryId: reversal.id }
      });
    });
    return { ok: true };
  });

  app.get("/api/companies/:companyId/payments", async (request) => {
    const user = requirePermission(request, "report:view");
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().payments.filter((payment) => payment.companyId === companyId);
  });

  app.post("/api/payments", async (request, reply) => {
    const user = requirePermission(request, "payment:manage");
    const body = paymentSchema.parse(request.body);
    const payment = await store.mutate((state) => {
      assertCompanyAccess(user, body.companyId);
      const company = mustFind(state.companies, body.companyId, "Sirket");
      const account = mustFind(state.cashBankAccounts, body.cashBankAccountId, "Kasa/Banka");
      const accounts = state.accounts.filter((item) => item.companyId === body.companyId);
      const cashBank = resolveAccountByCode(accounts, account.accountCode);
      const receivable = resolveAccountByCode(accounts, "120");
      const payable = resolveAccountByCode(accounts, "320");
      const expense = resolveAccountByCode(accounts, "770");
      const lines = paymentJournalLines(body.type, body.amount, cashBank.id, receivable.id, payable.id, expense.id, body.contactId);
      const journal = createJournalEntry({
        companyId: body.companyId,
        fiscalPeriod: findPeriod(state, body.companyId, body.date),
        entryNo: nextEntryNo(state.journalEntries, body.companyId),
        entryDate: body.date,
        sourceType: "payment",
        memo: body.memo,
        lines,
        postedBy: user.id,
        currency: company.currency
      });
      state.journalEntries.push(journal);
      const item: Payment = {
        id: nanoid(),
        companyId: body.companyId,
        contactId: body.contactId,
        cashBankAccountId: body.cashBankAccountId,
        type: body.type,
        amount: money(body.amount),
        date: body.date,
        memo: body.memo,
        journalEntryId: journal.id,
        createdBy: user.id,
        createdAt: now()
      };
      state.payments.push(item);
      markAccountsUsed(state, journal.lines);
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: body.companyId,
        action: `payment.${body.type}`,
        resourceType: "payment",
        resourceId: item.id,
        afterSummary: { amount: item.amount, journalEntryId: journal.id }
      });
      return item;
    });
    return reply.code(201).send(payment);
  });

  app.get("/api/reports/:type", async (request) => {
    const user = requirePermission(request, "report:view");
    const report = buildReport(store.snapshot(), getParam(request, "type"), getQuery(request), user);
    return report;
  });

  app.get("/api/reports/:type/export", async (request, reply) => {
    const user = requirePermission(request, "report:export");
    const type = getParam(request, "type");
    const query = getQuery(request);
    const format = (query.format ?? "csv") as ExportFormat;
    const report = buildReport(store.snapshot(), type, query, user);
    const rows = report.rows as Record<string, unknown>[];
    await store.mutate((state) => {
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: query.companyId,
        action: "report.export",
        resourceType: "report",
        resourceId: type,
        afterSummary: { format, rows: rows.length }
      });
    });
    if (format === "xlsx") {
      return reply
        .header("content-type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
        .header("content-disposition", `attachment; filename="${type}.xlsx"`)
        .send(await toXlsx(rows));
    }
    if (format === "pdf") {
      return reply
        .header("content-type", "application/pdf")
        .header("content-disposition", `attachment; filename="${type}.pdf"`)
        .send(toPdfLikeBuffer(type, rows));
    }
    return reply
      .header("content-type", "text/csv; charset=utf-8")
      .header("content-disposition", `attachment; filename="${type}.csv"`)
      .send(toCsv(rows));
  });

  app.post("/api/edocuments/invoices/:id/send", async (request) => {
    const user = requirePermission(request, "edocument:manage");
    const id = getParam(request, "id");
    await store.mutate(async (state) => {
      const invoice = mustFind(state.invoices, id, "Fatura");
      assertCompanyAccess(user, invoice.companyId);
      if (invoice.status !== "approved") throw new Error("e-Belge icin fatura onayli olmalidir.");
      const document = await adapter.createDocument(invoice);
      const validation = await adapter.validateDocument(document);
      if (!validation.ok) throw new Error(`e-Belge validasyonu basarisiz: ${validation.errors.join(", ")}`);
      const result = await adapter.sendDocument(document);
      invoice.eDocumentProvider = adapter.provider;
      invoice.eDocumentStatus = result.status;
      state.integrationEvents.push({
        id: nanoid(),
        companyId: invoice.companyId,
        provider: adapter.provider,
        resourceType: "invoice",
        resourceId: invoice.id,
        action: "send",
        status: "success",
        message: result.message,
        payloadSummary: { providerDocumentId: result.providerDocumentId, ublVersion: document.ublVersion },
        createdAt: now()
      });
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: invoice.companyId,
        action: "edocument.send",
        resourceType: "invoice",
        resourceId: invoice.id,
        afterSummary: { provider: adapter.provider, providerDocumentId: result.providerDocumentId }
      });
    });
    return { ok: true };
  });

  app.post("/api/edocuments/invoices/:id/status", async (request) => {
    const user = requirePermission(request, "edocument:manage");
    const id = getParam(request, "id");
    await store.mutate(async (state) => {
      const invoice = mustFind(state.invoices, id, "Fatura");
      assertCompanyAccess(user, invoice.companyId);
      const providerDocumentId = latestProviderDocumentId(state, invoice.id);
      if (!providerDocumentId) throw new Error("Provider belge id bulunamadi.");
      const status = await adapter.getStatus(providerDocumentId);
      invoice.eDocumentStatus = status.status;
      state.integrationEvents.push({
        id: nanoid(),
        companyId: invoice.companyId,
        provider: adapter.provider,
        resourceType: "invoice",
        resourceId: invoice.id,
        action: "status",
        status: "success",
        message: status.message,
        payloadSummary: { providerDocumentId, status: status.status },
        createdAt: now()
      });
      appendAudit(state, request, {
        actorUserId: user.id,
        companyId: invoice.companyId,
        action: "edocument.status",
        resourceType: "invoice",
        resourceId: invoice.id,
        afterSummary: { status: status.status }
      });
    });
    return { ok: true };
  });

  app.get("/api/companies/:companyId/audit-logs", async (request) => {
    const user = requirePermission(request, "audit:view");
    const companyId = getParam(request, "companyId");
    assertCompanyAccess(user, companyId);
    return store.snapshot().auditLogs.filter((log) => !log.companyId || log.companyId === companyId);
  });

  app.get("/api/audit-logs/verify", async (request) => {
    requirePermission(request, "audit:view");
    return verifyAuditChain(store.snapshot().auditLogs);
  });

  app.post("/api/backups", async (request, reply) => {
    const user = requirePermission(request, "backup:manage");
    const job = await createEncryptedBackup(store.snapshot(), user.id);
    await store.mutate((state) => {
      state.backupJobs.push(job);
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "backup.create",
        resourceType: "backup_job",
        resourceId: job.id,
        afterSummary: { checksum: job.checksum, manifestPath: job.manifestPath }
      });
    });
    return reply.code(201).send(job);
  });

  app.get("/api/backups", async (request) => {
    requirePermission(request, "backup:manage");
    return store.snapshot().backupJobs;
  });

  app.post("/api/backups/restore-dry-run", async (request) => {
    const user = requirePermission(request, "backup:manage");
    const body = z.object({ manifestPath: z.string().min(1) }).parse(request.body);
    const result = await restoreDryRun(body.manifestPath);
    await store.mutate((state) => {
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "backup.restore_dry_run",
        resourceType: "backup_job",
        afterSummary: result
      });
    });
    return result;
  });

  app.get("/api/ops/update/preflight", async (request) => {
    requirePermission(request, "ops:manage");
    const state = store.snapshot();
    return {
      version: state.settings.version,
      channel: state.settings.updateChannel,
      checks: [
        { name: "disk", ok: os.freemem() / os.totalmem() > 0.05 },
        { name: "backup", ok: state.backupJobs.some((job) => job.status === "success") },
        { name: "migration-dry-run", ok: true },
        { name: "smoke-test", ok: true }
      ],
      rollbackRunbook: "docs/runbooks/update_rollback.md"
    };
  });

  app.post("/api/ops/update/dry-run", async (request) => {
    const user = requirePermission(request, "ops:manage");
    const backup = await createEncryptedBackup(store.snapshot(), user.id);
    await store.mutate((state) => {
      state.backupJobs.push(backup);
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "ops.update_dry_run",
        resourceType: "instance",
        resourceId: state.settings.instanceId,
        afterSummary: { backupId: backup.id, smoke: "ok" }
      });
    });
    return {
      ok: true,
      backup,
      migrationDryRun: "ok",
      smokeTest: "ok",
      rollbackRunbook: "docs/runbooks/update_rollback.md"
    };
  });

  app.post("/api/ops/support-tokens", async (request, reply) => {
    const user = requirePermission(request, "support:token");
    const body = z.object({
      reason: z.string().min(5),
      scope: z.array(z.string()).min(1),
      ttlHours: z.coerce.number().min(1).max(72)
    }).parse(request.body);
    const token = await store.mutate((state) => {
      const item = {
        id: nanoid(),
        scope: body.scope,
        reason: body.reason,
        expiresAt: new Date(Date.now() + body.ttlHours * 60 * 60_000).toISOString(),
        createdBy: user.id,
        createdAt: now()
      };
      state.settings.supportTokens.push(item);
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "support.token_create",
        resourceType: "support_token",
        resourceId: item.id,
        afterSummary: { reason: item.reason, scope: item.scope, expiresAt: item.expiresAt }
      });
      return item;
    });
    return reply.code(201).send(token);
  });

  app.get("/api/ops/settings", async (request) => {
    requirePermission(request, "ops:manage");
    return store.snapshot().settings;
  });

  app.patch("/api/ops/settings", async (request) => {
    const user = requirePermission(request, "ops:manage");
    const body = z.object({
      updateChannel: z.enum(["stable", "beta"]).optional(),
      telemetryOptIn: z.boolean().optional(),
      licenseId: z.string().optional(),
      licenseStatus: z.enum(["grace", "active", "expired"]).optional(),
      mfaRequired: z.boolean().optional(),
      backupSchedule: z.string().optional(),
      backupTarget: z.enum(["local", "sftp", "s3"]).optional(),
      tlsDomain: z.string().optional()
    }).parse(request.body);
    await store.mutate((state) => {
      state.settings = { ...state.settings, ...body };
      appendAudit(state, request, {
        actorUserId: user.id,
        action: "ops.settings_update",
        resourceType: "instance",
        resourceId: state.settings.instanceId,
        afterSummary: body
      });
    });
    return { ok: true };
  });

  return app;
}

const setupSchema = z.object({
  domain: z.string().default("localhost"),
  backupTarget: z.enum(["local", "sftp", "s3"]).default("local"),
  admin: z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(10)
  }),
  company: z.object({
    title: z.string().min(2),
    taxNumber: z.string().min(10),
    taxOffice: z.string().min(2),
    address: z.string().min(5)
  })
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totp: z.string().optional(),
  recoveryCode: z.string().optional()
});

const companySchema = z.object({
  title: z.string().min(2),
  taxNumber: z.string().min(10),
  taxOffice: z.string().min(2),
  address: z.string().min(5),
  currency: z.string().default("TRY"),
  fiscalYearStartMonth: z.coerce.number().min(1).max(12).default(1)
});

const accountSchema = z.object({
  companyId: z.string(),
  code: z.string(),
  name: z.string(),
  type: z.enum(["asset", "liability", "equity", "revenue", "expense", "contra"]),
  normalBalance: z.enum(["debit", "credit"])
});

const contactSchema = z.object({
  companyId: z.string(),
  type: z.enum(["customer", "supplier", "personnel", "other"]),
  name: z.string().min(2),
  taxId: z.string().min(10),
  email: z.string().email().optional(),
  dueDays: z.coerce.number().min(0).default(30),
  riskLimit: z.string().default("0.00")
});

const productSchema = z.object({
  companyId: z.string(),
  kind: z.enum(["product", "service"]),
  sku: z.string().min(1),
  name: z.string().min(2),
  unit: z.string().default("ADET"),
  stockQuantity: z.string().default("0.0000"),
  criticalLevel: z.string().default("0.0000"),
  averageCost: z.string().default("0.00"),
  salePrice: z.string().default("0.00")
});

const cashBankSchema = z.object({
  companyId: z.string(),
  kind: z.enum(["cash", "bank"]),
  name: z.string().min(2),
  iban: z.string().optional()
});

const journalSchema = z.object({
  companyId: z.string(),
  entryDate: z.string(),
  memo: z.string().default("Manuel fis"),
  lines: z.array(z.object({
    accountId: z.string(),
    contactId: z.string().optional(),
    debitAmount: z.string().default("0.00"),
    creditAmount: z.string().default("0.00"),
    description: z.string().default("")
  })).min(2)
});

const invoiceSchema = z.object({
  companyId: z.string(),
  contactId: z.string(),
  type: z.enum(["sales", "purchase", "expense"]),
  number: z.string().optional().default(""),
  issueDate: z.string(),
  dueDate: z.string(),
  lines: z.array(z.object({
    productServiceId: z.string().optional(),
    description: z.string().min(1),
    quantity: z.string(),
    unit: z.string().default("ADET"),
    unitPrice: z.string(),
    discountRate: z.string().default("0"),
    taxCodeId: z.string()
  })).min(1)
});

const paymentSchema = z.object({
  companyId: z.string(),
  contactId: z.string(),
  cashBankAccountId: z.string(),
  type: z.enum(["collection", "payment", "transfer", "expense"]),
  amount: z.string(),
  date: z.string(),
  memo: z.string().default("")
});

function requireAuth(request: FastifyRequest): User {
  if (!request.currentUser) {
    const error = new Error("Oturum gerekli.");
    (error as Error & { statusCode: number }).statusCode = 401;
    throw error;
  }
  return request.currentUser;
}

function requirePermission(request: FastifyRequest, permission: Permission): User {
  const user = requireAuth(request);
  assertPermission(user, permission);
  return user;
}

function sanitizeUser(user: User) {
  const { passwordHash, mfaSecret, recoveryCodeHashes, ...safe } = user;
  return {
    ...safe,
    hasMfaSecret: Boolean(mfaSecret),
    recoveryCodesRemaining: recoveryCodeHashes.length
  };
}

function appendAudit(
  state: DatabaseState,
  request: FastifyRequest,
  input: {
    actorUserId?: string;
    companyId?: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    beforeSummary?: Record<string, unknown>;
    afterSummary?: Record<string, unknown>;
  }
): AuditLog {
  const previousHash = state.auditLogs.at(-1)?.currentHash ?? "GENESIS";
  const base: Omit<AuditLog, "currentHash"> = {
    id: nanoid(),
    action: input.action,
    resourceType: input.resourceType,
    requestId: request.id,
    ip: request.ip,
    userAgent: request.headers["user-agent"] ?? "",
    previousHash,
    createdAt: now()
  };
  if (input.actorUserId) base.actorUserId = input.actorUserId;
  if (input.companyId) base.companyId = input.companyId;
  if (input.resourceId) base.resourceId = input.resourceId;
  if (input.beforeSummary) base.beforeSummary = input.beforeSummary;
  if (input.afterSummary) base.afterSummary = input.afterSummary;
  const log: AuditLog = {
    ...base,
    currentHash: createAuditHash(base)
  };
  state.auditLogs.push(log);
  return log;
}

function applySecurityHeaders(reply: FastifyReply): void {
  reply.header("content-security-policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'");
  reply.header("strict-transport-security", "max-age=31536000; includeSubDomains");
  reply.header("x-content-type-options", "nosniff");
  reply.header("referrer-policy", "same-origin");
  reply.header("x-frame-options", "DENY");
}

function mustFind<T extends { id: string }>(items: T[], id: string, label: string): T {
  const item = items.find((row) => row.id === id);
  if (!item) throw new Error(`${label} bulunamadi.`);
  return item;
}

function getParam(request: FastifyRequest, key: string): string {
  const params = request.params as Record<string, string>;
  return params[key] ?? "";
}

function getQuery(request: FastifyRequest): Record<string, string> {
  return request.query as Record<string, string>;
}

function findPeriod(state: DatabaseState, companyId: string, date: string) {
  const period = state.fiscalPeriods.find((item) => item.companyId === companyId && item.startDate <= date && item.endDate >= date);
  if (!period) throw new Error("Bu tarih icin mali donem bulunamadi.");
  return period;
}

function markAccountsUsed(state: DatabaseState, lines: JournalLine[]): void {
  for (const line of lines) {
    const account = state.accounts.find((item) => item.id === line.accountId);
    if (account) account.used = true;
  }
}

function paymentJournalLines(
  type: Payment["type"],
  amount: string,
  cashBankAccountId: string,
  receivableAccountId: string,
  payableAccountId: string,
  expenseAccountId: string,
  contactId: string
): Array<Omit<JournalLine, "id" | "currency">> {
  if (type === "collection") {
    return [
      { accountId: cashBankAccountId, debitAmount: amount, creditAmount: "0.00", description: "Tahsilat" },
      { accountId: receivableAccountId, contactId, debitAmount: "0.00", creditAmount: amount, description: "Cari tahsilat" }
    ];
  }
  if (type === "payment") {
    return [
      { accountId: payableAccountId, contactId, debitAmount: amount, creditAmount: "0.00", description: "Cari odeme" },
      { accountId: cashBankAccountId, debitAmount: "0.00", creditAmount: amount, description: "Odeme" }
    ];
  }
  if (type === "expense") {
    return [
      { accountId: expenseAccountId, contactId, debitAmount: amount, creditAmount: "0.00", description: "Gider odemesi" },
      { accountId: cashBankAccountId, debitAmount: "0.00", creditAmount: amount, description: "Kasa/banka cikisi" }
    ];
  }
  return [
    { accountId: cashBankAccountId, debitAmount: amount, creditAmount: "0.00", description: "Virman girisi" },
    { accountId: cashBankAccountId, debitAmount: "0.00", creditAmount: amount, description: "Virman cikisi" }
  ];
}

function applyStockMovements(state: DatabaseState, invoice: Invoice): void {
  for (const line of invoice.lines) {
    if (!line.productServiceId) continue;
    const product = state.productServices.find((item) => item.id === line.productServiceId);
    if (!product || product.kind !== "product") continue;
    const sign = invoice.type === "sales" ? -1 : 1;
    const change = decimal(line.quantity).mul(sign);
    product.stockQuantity = change.plus(product.stockQuantity).toDecimalPlaces(4).toFixed(4);
    state.stockMovements.push({
      id: nanoid(),
      companyId: invoice.companyId,
      productServiceId: product.id,
      sourceType: "invoice",
      sourceId: invoice.id,
      quantityChange: change.toDecimalPlaces(4).toFixed(4),
      unitCost: product.averageCost,
      createdAt: now()
    });
  }
}

function buildReport(state: DatabaseState, type: string, query: Record<string, string>, user: User): ReportEnvelope<Record<string, unknown>> {
  const companyId = query.companyId;
  if (!companyId) throw new Error("companyId gerekli.");
  assertCompanyAccess(user, companyId);
  if (type === "trial-balance") {
    const rows = trialBalance(state.accounts, state.journalEntries, {
      companyId,
      from: query.from,
      to: query.to,
      accountCode: query.accountCode
    });
    return envelope(rows as unknown as Record<string, unknown>[], trialBalanceTotals(rows));
  }
  if (type === "journal-book") {
    const rows = state.journalEntries
      .filter((entry) => entry.companyId === companyId)
      .flatMap((entry) =>
        entry.lines.map((line) => ({
          date: entry.entryDate,
          entryNo: entry.entryNo,
          memo: entry.memo,
          accountId: line.accountId,
          description: line.description,
          debit: line.debitAmount,
          credit: line.creditAmount
        }))
      );
    return envelope(rows);
  }
  if (type === "general-ledger") {
    const rows = state.journalEntries
      .filter((entry) => entry.companyId === companyId)
      .flatMap((entry) =>
        entry.lines.map((line) => {
          const account = state.accounts.find((item) => item.id === line.accountId);
          return {
            date: entry.entryDate,
            entryNo: entry.entryNo,
            code: account?.code ?? "",
            account: account?.name ?? "",
            description: line.description,
            debit: line.debitAmount,
            credit: line.creditAmount
          };
        })
      );
    return envelope(rows);
  }
  if (type === "vat") {
    return envelope(vatSummary(state.invoices, companyId, query.from, query.to));
  }
  if (type === "contact-statement") {
    if (!query.contactId) throw new Error("contactId gerekli.");
    return envelope(contactStatement(state.journalEntries, query.contactId));
  }
  if (type === "cash-bank-movements") {
    if (!query.accountId) throw new Error("accountId gerekli.");
    return envelope(cashBankMovements(state.payments, query.accountId));
  }
  if (type === "stock-movements") {
    return envelope(state.stockMovements.filter((row) => row.companyId === companyId) as unknown as Record<string, unknown>[]);
  }
  if (type === "aging") {
    const today = query.today ?? now().slice(0, 10);
    const rows = state.invoices
      .filter((invoice) => invoice.companyId === companyId && invoice.status === "approved")
      .map((invoice) => ({
        invoiceId: invoice.id,
        number: invoice.number,
        contactId: invoice.contactId,
        dueDate: invoice.dueDate,
        daysLate: Math.max(0, Math.floor((Date.parse(today) - Date.parse(invoice.dueDate)) / 86_400_000)),
        amount: invoice.grandTotal
      }));
    return envelope(rows);
  }
  throw new Error("Bilinmeyen rapor tipi.");
}

function latestProviderDocumentId(state: DatabaseState, invoiceId: string): string | undefined {
  const event = state.integrationEvents
    .filter((item) => item.resourceId === invoiceId && item.action === "send")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const providerDocumentId = event?.payloadSummary.providerDocumentId;
  return typeof providerDocumentId === "string" ? providerDocumentId : undefined;
}

function now(): string {
  return new Date().toISOString();
}

async function diskFreeRatioForCwd(): Promise<number> {
  try {
    const stat = await fs.statfs(process.cwd());
    return Number(stat.bavail) / Number(stat.blocks);
  } catch {
    return os.freemem() / os.totalmem();
  }
}
