import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Banknote,
  Boxes,
  Building2,
  Check,
  FileSpreadsheet,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  NotebookTabs,
  RefreshCw,
  ReceiptText,
  ShieldCheck,
  UploadCloud,
  UsersRound,
  WalletCards
} from "lucide-react";
import type { Account, Invoice, TrialBalanceRow } from "@furkan/shared";
import {
  api,
  getAuditLogs,
  getBackups,
  getBootstrap,
  getCatalogs,
  getHealth,
  getPeriods,
  getSetupStatus,
  getTrialBalance,
  getVatReport,
  patch,
  post,
  verifyAudit,
  type Bootstrap,
  type Catalogs
} from "./api";
import "./styles.css";

const queryClient = new QueryClient();

function Root() {
  return (
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}

function App() {
  const setup = useQuery({ queryKey: ["setup"], queryFn: getSetupStatus, retry: false });
  const me = useQuery({ queryKey: ["me"], queryFn: () => api("/auth/me"), retry: false, enabled: setup.data?.setupComplete });

  if (setup.isLoading) return <FullScreenState label="Sistem durumu okunuyor" />;
  if (!setup.data?.setupComplete) return <SetupWizard onDone={() => void setup.refetch()} />;
  if (me.isError) return <Login onDone={() => void me.refetch()} />;
  if (me.isLoading) return <FullScreenState label="Oturum kontrol ediliyor" />;
  return <Workspace />;
}

function SetupWizard({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({
    domain: "localhost",
    backupTarget: "local",
    adminName: "Furkan Admin",
    adminEmail: "admin@furkan.local",
    adminPassword: "Degistir-12345",
    companyTitle: "Furkan Muhasebe Demo Ltd.",
    taxNumber: "1234567890",
    taxOffice: "Kadikoy",
    address: "Istanbul"
  });
  const mutation = useMutation({
    mutationFn: () =>
      post("/setup/initialize", {
        domain: form.domain,
        backupTarget: form.backupTarget,
        admin: { name: form.adminName, email: form.adminEmail, password: form.adminPassword },
        company: {
          title: form.companyTitle,
          taxNumber: form.taxNumber,
          taxOffice: form.taxOffice,
          address: form.address
        }
      }),
    onSuccess: onDone
  });

  return (
    <main className="setup-screen">
      <section className="setup-panel">
        <div className="panel-title">
          <Building2 />
          <div>
            <h1>Furkan Muhasebe Kurulumu</h1>
            <p>Admin, ilk sirket, TLS alan adi ve yedek hedefi tek akista olusturulur.</p>
          </div>
        </div>
        <div className="form-grid">
          <Text label="Alan adi" value={form.domain} onChange={(domain) => setForm({ ...form, domain })} />
          <Select
            label="Yedek hedefi"
            value={form.backupTarget}
            onChange={(backupTarget) => setForm({ ...form, backupTarget })}
            options={["local", "sftp", "s3"]}
          />
          <Text label="Admin ad soyad" value={form.adminName} onChange={(adminName) => setForm({ ...form, adminName })} />
          <Text label="Admin e-posta" value={form.adminEmail} onChange={(adminEmail) => setForm({ ...form, adminEmail })} />
          <Text label="Admin parola" type="password" value={form.adminPassword} onChange={(adminPassword) => setForm({ ...form, adminPassword })} />
          <Text label="Sirket unvani" value={form.companyTitle} onChange={(companyTitle) => setForm({ ...form, companyTitle })} />
          <Text label="Vergi no/TCKN" value={form.taxNumber} onChange={(taxNumber) => setForm({ ...form, taxNumber })} />
          <Text label="Vergi dairesi" value={form.taxOffice} onChange={(taxOffice) => setForm({ ...form, taxOffice })} />
          <Text label="Adres" value={form.address} onChange={(address) => setForm({ ...form, address })} />
        </div>
        <button className="primary" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          <Check size={18} /> Kurulumu tamamla
        </button>
        <ErrorText error={mutation.error} />
      </section>
    </main>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("admin@furkan.local");
  const [password, setPassword] = useState("Degistir-12345");
  const [totp, setTotp] = useState("");
  const mutation = useMutation({
    mutationFn: () => post("/auth/login", { email, password, totp: totp || undefined }),
    onSuccess: onDone
  });

  return (
    <main className="setup-screen">
      <section className="login-panel">
        <div className="panel-title">
          <KeyRound />
          <div>
            <h1>Giris</h1>
            <p>Oturumlar IP ve cihaz bilgisiyle audit log'a islenir.</p>
          </div>
        </div>
        <Text label="E-posta" value={email} onChange={setEmail} />
        <Text label="Parola" type="password" value={password} onChange={setPassword} />
        <Text label="MFA kodu" value={totp} onChange={setTotp} placeholder="Zorunluysa" />
        <button className="primary" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          <KeyRound size={18} /> Giris yap
        </button>
        <ErrorText error={mutation.error} />
      </section>
    </main>
  );
}

function Workspace() {
  const qc = useQueryClient();
  const bootstrap = useQuery({ queryKey: ["bootstrap"], queryFn: getBootstrap });
  const health = useQuery({ queryKey: ["health"], queryFn: getHealth, refetchInterval: 30_000 });
  const [tab, setTab] = useState("dashboard");
  const [companyId, setCompanyId] = useState("");
  const activeCompanyId = companyId || bootstrap.data?.companies[0]?.id || "";
  const catalogs = useQuery({
    queryKey: ["catalogs", activeCompanyId],
    queryFn: () => getCatalogs(activeCompanyId),
    enabled: Boolean(activeCompanyId)
  });
  const periods = useQuery({
    queryKey: ["periods", activeCompanyId],
    queryFn: () => getPeriods(activeCompanyId),
    enabled: Boolean(activeCompanyId)
  });
  const logout = useMutation({
    mutationFn: () => post("/auth/logout", {}),
    onSuccess: () => {
      qc.clear();
      window.location.reload();
    }
  });

  if (bootstrap.isLoading || catalogs.isLoading) return <FullScreenState label="Calisma alani hazirlaniyor" />;
  if (!bootstrap.data || !catalogs.data || !activeCompanyId) return <FullScreenState label="Sirket bulunamadi" />;

  const firstCompany = bootstrap.data.companies[0];
  if (!firstCompany) return <FullScreenState label="Sirket bulunamadi" />;
  const activeCompany = bootstrap.data.companies.find((company) => company.id === activeCompanyId) ?? firstCompany;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Landmark size={24} />
          <div>
            <strong>Furkan Muhasebe</strong>
            <span>v{bootstrap.data.settings.version}</span>
          </div>
        </div>
        <select className="company-select" value={activeCompanyId} onChange={(event) => setCompanyId(event.target.value)}>
          {bootstrap.data.companies.map((company) => (
            <option key={company.id} value={company.id}>
              {company.title}
            </option>
          ))}
        </select>
        <nav className="nav-list">
          <NavButton icon={<Activity />} label="Genel" active={tab === "dashboard"} onClick={() => setTab("dashboard")} />
          <NavButton icon={<NotebookTabs />} label="Muhasebe" active={tab === "ledger"} onClick={() => setTab("ledger")} />
          <NavButton icon={<ReceiptText />} label="Fatura" active={tab === "invoice"} onClick={() => setTab("invoice")} />
          <NavButton icon={<WalletCards />} label="Kasa/Banka" active={tab === "payments"} onClick={() => setTab("payments")} />
          <NavButton icon={<UsersRound />} label="Cari/Stok" active={tab === "masters"} onClick={() => setTab("masters")} />
          <NavButton icon={<FileSpreadsheet />} label="Rapor" active={tab === "reports"} onClick={() => setTab("reports")} />
          <NavButton icon={<ShieldCheck />} label="Audit/Ops" active={tab === "audit"} onClick={() => setTab("audit")} />
        </nav>
        <button className="ghost full" onClick={() => logout.mutate()}>
          <LogOut size={17} /> Cikis
        </button>
      </aside>
      <main className="content">
        <header className="topbar">
          <div>
            <h1>{activeCompany.title}</h1>
            <p>{bootstrap.data.user.name} · {bootstrap.data.user.role}</p>
          </div>
          <div className="health-strip">
            <StatusPill label="App" value={health.data?.app ?? "ok"} />
            <StatusPill label="Backup" value={health.data?.backup ?? "warn"} />
            <StatusPill label="TLS" value={health.data?.tls ?? "warn"} />
            <StatusPill label="Lisans" value={bootstrap.data.settings.licenseStatus} />
          </div>
        </header>
        {tab === "dashboard" && <Dashboard bootstrap={bootstrap.data} catalogs={catalogs.data} companyId={activeCompanyId} />}
        {tab === "ledger" && <LedgerPanel companyId={activeCompanyId} catalogs={catalogs.data} periods={periods.data ?? []} />}
        {tab === "invoice" && <InvoicePanel companyId={activeCompanyId} catalogs={catalogs.data} />}
        {tab === "payments" && <PaymentPanel companyId={activeCompanyId} catalogs={catalogs.data} />}
        {tab === "masters" && <MastersPanel companyId={activeCompanyId} catalogs={catalogs.data} />}
        {tab === "reports" && <ReportsPanel companyId={activeCompanyId} catalogs={catalogs.data} />}
        {tab === "audit" && <AuditOpsPanel companyId={activeCompanyId} />}
      </main>
    </div>
  );
}

function Dashboard({ bootstrap, catalogs, companyId }: { bootstrap: Bootstrap; catalogs: Catalogs; companyId: string }) {
  const trial = useQuery({ queryKey: ["trial", companyId], queryFn: () => getTrialBalance(companyId) });
  const totals = trial.data?.totals ?? {};
  return (
    <section className="grid two">
      <Panel title="Finansal Ozet" icon={<Activity />}>
        <div className="metric-row">
          <Metric label="Fatura" value={String(catalogs.invoices.length)} />
          <Metric label="Fis" value={String(catalogs.journals.length)} />
          <Metric label="Cari" value={String(catalogs.contacts.length)} />
          <Metric label="Hesap" value={String(catalogs.accounts.length)} />
        </div>
        <div className="balance-line">
          <span>Mizan borc</span>
          <strong>{totals.debit ?? "0.00"}</strong>
          <span>Mizan alacak</span>
          <strong>{totals.credit ?? "0.00"}</strong>
        </div>
      </Panel>
      <Panel title="Self-host Durumu" icon={<ShieldCheck />}>
        <div className="kv">
          <span>Update kanali</span><strong>{bootstrap.settings.updateChannel}</strong>
          <span>Yedek hedefi</span><strong>{bootstrap.settings.backupTarget}</strong>
          <span>Telemetry</span><strong>{bootstrap.settings.telemetryOptIn ? "opt-in" : "kapali"}</strong>
          <span>TLS alan adi</span><strong>{bootstrap.settings.tlsDomain || "tanimsiz"}</strong>
        </div>
      </Panel>
      <Panel title="Son Faturalar" icon={<ReceiptText />}>
        <DataTable rows={catalogs.invoices.slice(-5).reverse()} columns={["number", "type", "status", "grandTotal", "eDocumentStatus"]} />
      </Panel>
      <Panel title="Hesap Plani" icon={<NotebookTabs />}>
        <DataTable rows={catalogs.accounts.slice(0, 8)} columns={["code", "name", "type", "active"]} />
      </Panel>
    </section>
  );
}

function LedgerPanel({ companyId, catalogs, periods }: { companyId: string; catalogs: Catalogs; periods: Array<{ id: string; name: string; locked: boolean }> }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ memo: "Manuel satis tahakkuku", amount: "1200.00" });
  const createJournal = useMutation({
    mutationFn: () => {
      const debit = catalogs.accounts.find((account) => account.code === "120");
      const credit = catalogs.accounts.find((account) => account.code === "600");
      if (!debit || !credit) throw new Error("120/600 hesaplari bulunamadi.");
      return post("/journal-entries", {
        companyId,
        entryDate: today(),
        memo: form.memo,
        lines: [
          { accountId: debit.id, debitAmount: form.amount, creditAmount: "0.00", description: "Borc satiri" },
          { accountId: credit.id, debitAmount: "0.00", creditAmount: form.amount, description: "Alacak satiri" }
        ]
      });
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["catalogs", companyId] })
  });
  const lockPeriod = useMutation({
    mutationFn: (periodId: string) => post(`/periods/${periodId}/lock`, {}),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["periods", companyId] })
  });
  const unlockPeriod = useMutation({
    mutationFn: (periodId: string) => post(`/periods/${periodId}/unlock`, {}),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["periods", companyId] })
  });

  return (
    <section className="grid two">
      <Panel title="Yevmiye Fisi" icon={<NotebookTabs />}>
        <div className="form-grid compact">
          <Text label="Aciklama" value={form.memo} onChange={(memo) => setForm({ ...form, memo })} />
          <Text label="Tutar" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} />
        </div>
        <button className="primary" onClick={() => createJournal.mutate()}><Check size={18} /> Dengeli fis olustur</button>
        <ErrorText error={createJournal.error} />
      </Panel>
      <Panel title="Donem Kilidi" icon={<Lock />}>
        <DataTable rows={periods} columns={["name", "locked"]} />
        <div className="toolbar">
          {periods.map((period) => (
            <button className="ghost" key={period.id} onClick={() => period.locked ? unlockPeriod.mutate(period.id) : lockPeriod.mutate(period.id)}>
              <Lock size={16} /> {period.locked ? "Kilidi ac" : "Kilitle"} {period.name}
            </button>
          ))}
        </div>
      </Panel>
      <Panel title="Son Fisler" icon={<FileSpreadsheet />}>
        <DataTable rows={catalogs.journals.slice(-10).reverse()} columns={["entryNo", "entryDate", "sourceType", "status", "memo"]} />
      </Panel>
      <AccountEditor companyId={companyId} accounts={catalogs.accounts} />
    </section>
  );
}

function AccountEditor({ companyId, accounts }: { companyId: string; accounts: Account[] }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ code: "120.01", name: "Alt Alici Hesabi", type: "asset", normalBalance: "debit" });
  const mutation = useMutation({
    mutationFn: () => post("/accounts", { companyId, ...form }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["catalogs", companyId] })
  });
  return (
    <Panel title="Hesap Plani" icon={<NotebookTabs />}>
      <div className="form-grid compact">
        <Text label="Kod" value={form.code} onChange={(code) => setForm({ ...form, code })} />
        <Text label="Ad" value={form.name} onChange={(name) => setForm({ ...form, name })} />
        <Select label="Tip" value={form.type} onChange={(type) => setForm({ ...form, type })} options={["asset", "liability", "equity", "revenue", "expense", "contra"]} />
        <Select label="Karakter" value={form.normalBalance} onChange={(normalBalance) => setForm({ ...form, normalBalance })} options={["debit", "credit"]} />
      </div>
      <button className="primary" onClick={() => mutation.mutate()}><Check size={18} /> Alt hesap ekle</button>
      <DataTable rows={accounts.slice(0, 6)} columns={["code", "name", "used", "active"]} />
      <ErrorText error={mutation.error} />
    </Panel>
  );
}

function InvoicePanel({ companyId, catalogs }: { companyId: string; catalogs: Catalogs }) {
  const qc = useQueryClient();
  const defaultTax = catalogs.taxes.find((tax) => tax.code === "KDV20") ?? catalogs.taxes[0];
  const [form, setForm] = useState({
    type: "sales",
    contactId: catalogs.contacts[0]?.id ?? "",
    productServiceId: catalogs.products[0]?.id ?? "",
    description: "Danismanlik hizmeti",
    quantity: "1",
    unitPrice: "1000.00",
    taxCodeId: defaultTax?.id ?? ""
  });
  const createInvoice = useMutation({
    mutationFn: () =>
      post<Invoice>("/invoices", {
        companyId,
        contactId: form.contactId,
        type: form.type,
        issueDate: today(),
        dueDate: plusDays(30),
        lines: [
          {
            productServiceId: form.productServiceId || undefined,
            description: form.description,
            quantity: form.quantity,
            unit: "ADET",
            unitPrice: form.unitPrice,
            discountRate: "0",
            taxCodeId: form.taxCodeId
          }
        ]
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["catalogs", companyId] })
  });
  const action = useMutation({
    mutationFn: (path: string) => post(path, {}),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["catalogs", companyId] })
  });

  return (
    <section className="grid two">
      <Panel title="Fatura Olustur" icon={<ReceiptText />}>
        <div className="form-grid compact">
          <Select label="Tip" value={form.type} onChange={(type) => setForm({ ...form, type })} options={["sales", "purchase", "expense"]} />
          <Select label="Cari" value={form.contactId} onChange={(contactId) => setForm({ ...form, contactId })} options={catalogs.contacts.map((contact) => [contact.id, contact.name])} />
          <Select label="Urun/Hizmet" value={form.productServiceId} onChange={(productServiceId) => setForm({ ...form, productServiceId })} options={catalogs.products.map((product) => [product.id, product.name])} />
          <Text label="Aciklama" value={form.description} onChange={(description) => setForm({ ...form, description })} />
          <Text label="Miktar" value={form.quantity} onChange={(quantity) => setForm({ ...form, quantity })} />
          <Text label="Birim fiyat" value={form.unitPrice} onChange={(unitPrice) => setForm({ ...form, unitPrice })} />
          <Select label="KDV" value={form.taxCodeId} onChange={(taxCodeId) => setForm({ ...form, taxCodeId })} options={catalogs.taxes.map((tax) => [tax.id, tax.name])} />
        </div>
        <button className="primary" onClick={() => createInvoice.mutate()}><ReceiptText size={18} /> Fatura kaydet</button>
        <ErrorText error={createInvoice.error} />
      </Panel>
      <Panel title="Fatura Akislari" icon={<UploadCloud />}>
        <DataTable rows={catalogs.invoices.slice(-10).reverse()} columns={["number", "type", "status", "grandTotal", "eDocumentStatus"]} />
        <div className="row-actions">
          {catalogs.invoices.slice(-6).reverse().map((invoice) => (
            <div className="action-line" key={invoice.id}>
              <span>{invoice.number}</span>
              <button className="icon-btn" title="Onayla" onClick={() => action.mutate(`/invoices/${invoice.id}/approve`)} disabled={invoice.status !== "draft"}><Check size={16} /></button>
              <button className="icon-btn" title="e-Belge gonder" onClick={() => action.mutate(`/edocuments/invoices/${invoice.id}/send`)} disabled={invoice.status !== "approved"}><UploadCloud size={16} /></button>
              <button className="icon-btn" title="Durum sorgula" onClick={() => action.mutate(`/edocuments/invoices/${invoice.id}/status`)} disabled={!invoice.eDocumentProvider}><RefreshCw size={16} /></button>
            </div>
          ))}
        </div>
        <ErrorText error={action.error} />
      </Panel>
    </section>
  );
}

function PaymentPanel({ companyId, catalogs }: { companyId: string; catalogs: Catalogs }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    type: "collection",
    contactId: catalogs.contacts[0]?.id ?? "",
    cashBankAccountId: catalogs.cashBankAccounts[0]?.id ?? "",
    amount: "1200.00",
    memo: "Fatura tahsilati"
  });
  const mutation = useMutation({
    mutationFn: () => post("/payments", { companyId, ...form, date: today() }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["catalogs", companyId] })
  });
  return (
    <section className="grid two">
      <Panel title="Tahsilat/Odeme" icon={<WalletCards />}>
        <div className="form-grid compact">
          <Select label="Tip" value={form.type} onChange={(type) => setForm({ ...form, type })} options={["collection", "payment", "expense"]} />
          <Select label="Cari" value={form.contactId} onChange={(contactId) => setForm({ ...form, contactId })} options={catalogs.contacts.map((contact) => [contact.id, contact.name])} />
          <Select label="Kasa/Banka" value={form.cashBankAccountId} onChange={(cashBankAccountId) => setForm({ ...form, cashBankAccountId })} options={catalogs.cashBankAccounts.map((account) => [account.id, account.name])} />
          <Text label="Tutar" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} />
          <Text label="Aciklama" value={form.memo} onChange={(memo) => setForm({ ...form, memo })} />
        </div>
        <button className="primary" onClick={() => mutation.mutate()}><Banknote size={18} /> Kaydet ve fisi olustur</button>
        <ErrorText error={mutation.error} />
      </Panel>
      <Panel title="Kasa/Banka Hesaplari" icon={<Banknote />}>
        <DataTable rows={catalogs.cashBankAccounts} columns={["kind", "name", "currency", "accountCode"]} />
      </Panel>
    </section>
  );
}

function MastersPanel({ companyId, catalogs }: { companyId: string; catalogs: Catalogs }) {
  const qc = useQueryClient();
  const [contact, setContact] = useState({ type: "customer", name: "Yeni Musteri", taxId: "2222222222", riskLimit: "25000.00" });
  const [product, setProduct] = useState({ kind: "product", sku: "STK-001", name: "Ticari Mal", salePrice: "500.00" });
  const addContact = useMutation({
    mutationFn: () => post("/contacts", { companyId, ...contact }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["catalogs", companyId] })
  });
  const addProduct = useMutation({
    mutationFn: () => post("/products", { companyId, ...product, unit: "ADET", stockQuantity: "0.0000", criticalLevel: "5.0000", averageCost: "300.00" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["catalogs", companyId] })
  });
  return (
    <section className="grid two">
      <Panel title="Cari Kart" icon={<UsersRound />}>
        <div className="form-grid compact">
          <Select label="Tip" value={contact.type} onChange={(type) => setContact({ ...contact, type })} options={["customer", "supplier", "personnel", "other"]} />
          <Text label="Ad" value={contact.name} onChange={(name) => setContact({ ...contact, name })} />
          <Text label="Vergi/TCKN" value={contact.taxId} onChange={(taxId) => setContact({ ...contact, taxId })} />
          <Text label="Risk limiti" value={contact.riskLimit} onChange={(riskLimit) => setContact({ ...contact, riskLimit })} />
        </div>
        <button className="primary" onClick={() => addContact.mutate()}><UsersRound size={18} /> Cari ekle</button>
        <DataTable rows={catalogs.contacts} columns={["type", "name", "taxId", "riskLimit"]} />
      </Panel>
      <Panel title="Stok/Hizmet" icon={<Boxes />}>
        <div className="form-grid compact">
          <Select label="Tur" value={product.kind} onChange={(kind) => setProduct({ ...product, kind })} options={["product", "service"]} />
          <Text label="SKU" value={product.sku} onChange={(sku) => setProduct({ ...product, sku })} />
          <Text label="Ad" value={product.name} onChange={(name) => setProduct({ ...product, name })} />
          <Text label="Satis fiyat" value={product.salePrice} onChange={(salePrice) => setProduct({ ...product, salePrice })} />
        </div>
        <button className="primary" onClick={() => addProduct.mutate()}><Boxes size={18} /> Kart ekle</button>
        <DataTable rows={catalogs.products} columns={["sku", "name", "kind", "stockQuantity", "salePrice"]} />
      </Panel>
    </section>
  );
}

function ReportsPanel({ companyId, catalogs }: { companyId: string; catalogs: Catalogs }) {
  const trial = useQuery({ queryKey: ["trial", companyId], queryFn: () => getTrialBalance(companyId) });
  const vat = useQuery({ queryKey: ["vat", companyId], queryFn: () => getVatReport(companyId) });
  const [contactId, setContactId] = useState(catalogs.contacts[0]?.id ?? "");
  const statement = useQuery({
    queryKey: ["statement", companyId, contactId],
    queryFn: () => api(`/reports/contact-statement?companyId=${companyId}&contactId=${contactId}`),
    enabled: Boolean(contactId)
  });
  return (
    <section className="grid two">
      <Panel title="Mizan" icon={<FileSpreadsheet />}>
        <ExportLinks companyId={companyId} type="trial-balance" />
        <DataTable rows={(trial.data?.rows ?? []) as TrialBalanceRow[]} columns={["code", "name", "debit", "credit", "balanceDebit", "balanceCredit"]} />
      </Panel>
      <Panel title="KDV Raporu" icon={<ReceiptText />}>
        <ExportLinks companyId={companyId} type="vat" />
        <DataTable rows={(vat.data?.rows ?? []) as Record<string, unknown>[]} columns={["rate", "salesVat", "purchaseVat", "payableVat"]} />
      </Panel>
      <Panel title="Cari Ekstre" icon={<UsersRound />}>
        <Select label="Cari" value={contactId} onChange={setContactId} options={catalogs.contacts.map((contact) => [contact.id, contact.name])} />
        <DataTable rows={(statement.data as { rows?: Record<string, unknown>[] } | undefined)?.rows ?? []} columns={["date", "entryNo", "description", "debit", "credit"]} />
      </Panel>
      <Panel title="Diger Exportlar" icon={<UploadCloud />}>
        <div className="toolbar">
          <ExportLinks companyId={companyId} type="journal-book" />
          <ExportLinks companyId={companyId} type="general-ledger" />
          <ExportLinks companyId={companyId} type="aging" />
          <ExportLinks companyId={companyId} type="stock-movements" />
        </div>
      </Panel>
    </section>
  );
}

function AuditOpsPanel({ companyId }: { companyId: string }) {
  const qc = useQueryClient();
  const logs = useQuery({ queryKey: ["audit", companyId], queryFn: () => getAuditLogs(companyId) });
  const audit = useQuery({ queryKey: ["audit-verify"], queryFn: verifyAudit });
  const backups = useQuery({ queryKey: ["backups"], queryFn: getBackups });
  const backup = useMutation({
    mutationFn: () => post("/backups", {}),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["backups"] });
      void qc.invalidateQueries({ queryKey: ["health"] });
    }
  });
  const update = useMutation({ mutationFn: () => post("/ops/update/dry-run", {}) });
  const support = useMutation({
    mutationFn: () => post("/ops/support-tokens", { reason: "Destek incelemesi", scope: ["health", "logs"], ttlHours: 4 })
  });
  const settings = useMutation({
    mutationFn: () => patch("/ops/settings", { telemetryOptIn: false, updateChannel: "stable" })
  });
  return (
    <section className="grid two">
      <Panel title="Audit Zinciri" icon={<ShieldCheck />}>
        <div className="toolbar">
          <StatusPill label="Hash chain" value={audit.data?.ok ? "ok" : "warn"} />
          <button className="ghost" onClick={() => void audit.refetch()}><RefreshCw size={16} /> Dogrula</button>
        </div>
        <DataTable rows={(logs.data ?? []).slice(-12).reverse()} columns={["createdAt", "action", "resourceType", "ip"]} />
      </Panel>
      <Panel title="Yedek ve Restore" icon={<UploadCloud />}>
        <button className="primary" onClick={() => backup.mutate()}><UploadCloud size={18} /> Sifreli yedek al</button>
        <DataTable rows={backups.data ?? []} columns={["createdAt", "status", "target", "checksum"]} />
        <ErrorText error={backup.error} />
      </Panel>
      <Panel title="Update Manager" icon={<RefreshCw />}>
        <button className="primary" onClick={() => update.mutate()}><RefreshCw size={18} /> Dry-run + yedek + smoke</button>
        <pre className="pre">{update.data ? JSON.stringify(update.data, null, 2) : "Beklemede"}</pre>
      </Panel>
      <Panel title="KVKK Destek Kontrolleri" icon={<ShieldCheck />}>
        <div className="toolbar">
          <button className="ghost" onClick={() => support.mutate()}><KeyRound size={16} /> Sureli destek token'i</button>
          <button className="ghost" onClick={() => settings.mutate()}><ShieldCheck size={16} /> Ayarlari sertlestir</button>
        </div>
        <ErrorText error={support.error || settings.error} />
      </Panel>
    </section>
  );
}

function ExportLinks({ companyId, type }: { companyId: string; type: string }) {
  return (
    <div className="toolbar">
      {(["csv", "xlsx", "pdf"] as const).map((format) => (
        <a className="ghost link-btn" key={format} href={`/api/reports/${type}/export?companyId=${companyId}&format=${format}`}>
          {format.toUpperCase()}
        </a>
      ))}
    </div>
  );
}

function Panel({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        {icon}
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function NavButton({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button className={active ? "nav active" : "nav"} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Text({ label, value, onChange, type = "text", placeholder = "" }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Select({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<string | [string, string]>;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => {
          const pair = Array.isArray(option) ? option : [option, option];
          return <option key={pair[0]} value={pair[0]}>{pair[1]}</option>;
        })}
      </select>
    </label>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StatusPill({ label, value }: { label: string; value: string }) {
  const status = ["ok", "active", "stable"].includes(value) ? "ok" : value === "critical" || value === "expired" ? "critical" : "warn";
  return <span className={`pill ${status}`}>{label}: {value}</span>;
}

function DataTable({ rows, columns }: { rows: object[]; columns: string[] }) {
  const safeRows = useMemo(() => rows.slice(0, 25), [rows]);
  if (!safeRows.length) return <p className="muted">Kayit yok.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {safeRows.map((row, index) => {
            const record = row as Record<string, unknown>;
            return (
            <tr key={String(record.id ?? index)}>
              {columns.map((column) => <td key={column}>{formatCell(record[column])}</td>)}
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function FullScreenState({ label }: { label: string }) {
  return <main className="setup-screen"><div className="loading">{label}</div></main>;
}

function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return <p className="error">{error instanceof Error ? error.message : String(error)}</p>;
}

function formatCell(value: unknown): string {
  if (typeof value === "boolean") return value ? "evet" : "hayir";
  if (typeof value === "string" && value.length > 40) return `${value.slice(0, 37)}...`;
  return String(value ?? "");
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function plusDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
