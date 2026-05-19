CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_number text NOT NULL,
  title text NOT NULL,
  address text NOT NULL,
  tax_office text NOT NULL,
  currency char(3) NOT NULL DEFAULT 'TRY',
  fiscal_year_start_month integer NOT NULL CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email citext UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL,
  mfa_enabled boolean NOT NULL DEFAULT false,
  mfa_secret text,
  recovery_code_hashes text[] NOT NULL DEFAULT '{}',
  failed_login_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_company_scopes (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, company_id)
);

CREATE TABLE fiscal_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  locked boolean NOT NULL DEFAULT false,
  locked_by uuid REFERENCES users(id),
  locked_at timestamptz,
  CHECK (start_date <= end_date)
);

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  type text NOT NULL,
  normal_balance text NOT NULL CHECK (normal_balance IN ('debit', 'credit')),
  parent_code text,
  active boolean NOT NULL DEFAULT true,
  used boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, code)
);

CREATE TABLE contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  type text NOT NULL,
  name text NOT NULL,
  tax_id text NOT NULL,
  email text,
  due_days integer NOT NULL DEFAULT 30,
  risk_limit numeric(18,2) NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tax_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  rate numeric(7,4) NOT NULL,
  version text NOT NULL,
  valid_from date NOT NULL,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (company_id, code, version)
);

CREATE TABLE product_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('product', 'service')),
  sku text NOT NULL,
  name text NOT NULL,
  unit text NOT NULL,
  stock_quantity numeric(18,4) NOT NULL DEFAULT 0,
  critical_level numeric(18,4) NOT NULL DEFAULT 0,
  average_cost numeric(18,2) NOT NULL DEFAULT 0,
  sale_price numeric(18,2) NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, sku)
);

CREATE TABLE journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  fiscal_period_id uuid NOT NULL REFERENCES fiscal_periods(id),
  entry_no text NOT NULL,
  entry_date date NOT NULL,
  source_type text NOT NULL,
  source_id uuid,
  status text NOT NULL CHECK (status IN ('posted', 'reversed')),
  memo text NOT NULL,
  posted_by uuid NOT NULL REFERENCES users(id),
  posted_at timestamptz NOT NULL DEFAULT now(),
  reversed_entry_id uuid REFERENCES journal_entries(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, entry_no)
);

CREATE TABLE journal_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_entry_id uuid NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id),
  contact_id uuid REFERENCES contacts(id),
  debit_amount numeric(18,2) NOT NULL DEFAULT 0 CHECK (debit_amount >= 0),
  credit_amount numeric(18,2) NOT NULL DEFAULT 0 CHECK (credit_amount >= 0),
  currency char(3) NOT NULL DEFAULT 'TRY',
  description text NOT NULL,
  CHECK ((debit_amount > 0 AND credit_amount = 0) OR (credit_amount > 0 AND debit_amount = 0))
);

CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id),
  type text NOT NULL,
  number text NOT NULL,
  issue_date date NOT NULL,
  due_date date NOT NULL,
  status text NOT NULL,
  subtotal numeric(18,2) NOT NULL,
  tax_total numeric(18,2) NOT NULL,
  grand_total numeric(18,2) NOT NULL,
  journal_entry_id uuid REFERENCES journal_entries(id),
  cancellation_journal_entry_id uuid REFERENCES journal_entries(id),
  e_document_status text NOT NULL,
  e_document_provider text,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, number)
);

CREATE TABLE invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  product_service_id uuid REFERENCES product_services(id),
  description text NOT NULL,
  quantity numeric(18,4) NOT NULL,
  unit text NOT NULL,
  unit_price numeric(18,2) NOT NULL,
  discount_rate numeric(7,4) NOT NULL DEFAULT 0,
  tax_code_id uuid NOT NULL REFERENCES tax_codes(id),
  tax_rate numeric(7,4) NOT NULL,
  net_amount numeric(18,2) NOT NULL,
  tax_amount numeric(18,2) NOT NULL,
  gross_amount numeric(18,2) NOT NULL
);

CREATE TABLE cash_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('cash', 'bank')),
  name text NOT NULL,
  currency char(3) NOT NULL DEFAULT 'TRY',
  iban text,
  account_code text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES contacts(id),
  cash_bank_account_id uuid NOT NULL REFERENCES cash_bank_accounts(id),
  type text NOT NULL,
  amount numeric(18,2) NOT NULL,
  date date NOT NULL,
  memo text NOT NULL,
  journal_entry_id uuid NOT NULL REFERENCES journal_entries(id),
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id),
  actor_user_id uuid REFERENCES users(id),
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  before_summary jsonb,
  after_summary jsonb,
  request_id text NOT NULL,
  ip inet,
  user_agent text NOT NULL,
  previous_hash text NOT NULL,
  current_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX journal_entries_company_date_idx ON journal_entries(company_id, entry_date);
CREATE INDEX journal_lines_company_account_idx ON journal_lines(company_id, account_id);
CREATE INDEX invoices_company_status_idx ON invoices(company_id, status, issue_date);
CREATE INDEX audit_logs_company_created_idx ON audit_logs(company_id, created_at DESC);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
