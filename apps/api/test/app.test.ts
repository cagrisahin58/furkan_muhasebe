import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { JsonStore } from "../src/store.js";

let app: FastifyInstance;
let dir: string;
let cookie = "";

describe("api critical flow", () => {
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "furkan-api-"));
    app = await buildApp(new JsonStore(path.join(dir, "state.json")));
  });

  afterEach(async () => {
    await app.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("runs setup, login, invoice approval, report and backup flow", async () => {
    const setup = await app.inject({
      method: "POST",
      url: "/api/setup/initialize",
      payload: {
        domain: "localhost",
        backupTarget: "local",
        admin: { name: "Admin", email: "admin@example.com", password: "Degistir-12345" },
        company: { title: "Demo Ltd", taxNumber: "1234567890", taxOffice: "Kadikoy", address: "Istanbul" }
      }
    });
    expect(setup.statusCode).toBe(201);

    const login = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "admin@example.com", password: "Degistir-12345" }
    });
    expect(login.statusCode).toBe(200);
    cookie = login.headers["set-cookie"] as string;

    const bootstrap = await app.inject({ method: "GET", url: "/api/bootstrap", headers: { cookie } });
    expect(bootstrap.statusCode).toBe(200);
    const boot = bootstrap.json();
    const companyId = boot.companies[0].id as string;

    const catalogs = await Promise.all([
      app.inject({ method: "GET", url: `/api/companies/${companyId}/contacts`, headers: { cookie } }),
      app.inject({ method: "GET", url: `/api/companies/${companyId}/tax-codes`, headers: { cookie } })
    ]);
    const contactId = catalogs[0].json()[0].id as string;
    const taxCodeId = catalogs[1].json().find((tax: { code: string }) => tax.code === "KDV20").id as string;

    const invoice = await app.inject({
      method: "POST",
      url: "/api/invoices",
      headers: { cookie },
      payload: {
        companyId,
        contactId,
        type: "sales",
        issueDate: "2026-05-14",
        dueDate: "2026-06-13",
        lines: [{ description: "Hizmet", quantity: "1", unitPrice: "1000.00", taxCodeId }]
      }
    });
    expect(invoice.statusCode).toBe(201);
    const invoiceId = invoice.json().id as string;

    const approve = await app.inject({ method: "POST", url: `/api/invoices/${invoiceId}/approve`, headers: { cookie } });
    expect(approve.statusCode).toBe(200);

    const trial = await app.inject({ method: "GET", url: `/api/reports/trial-balance?companyId=${companyId}`, headers: { cookie } });
    expect(trial.statusCode).toBe(200);
    expect(trial.json().totals.debit).toBe("1200.00");
    expect(trial.json().totals.credit).toBe("1200.00");

    const audit = await app.inject({ method: "GET", url: "/api/audit-logs/verify", headers: { cookie } });
    expect(audit.json().ok).toBe(true);

    const backup = await app.inject({ method: "POST", url: "/api/backups", headers: { cookie } });
    expect(backup.statusCode).toBe(201);
    expect(backup.json().encrypted).toBe(true);
  });
});
