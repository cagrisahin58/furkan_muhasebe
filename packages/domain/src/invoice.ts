import type { Account, Invoice, InvoiceLine, JournalLine, TaxCode } from "@furkan/shared";
import { nanoid } from "nanoid";
import { add, decimal, money, quantity } from "./money.js";
import { resolveAccountByCode } from "./chartOfAccounts.js";

const now = () => new Date().toISOString();

export function calculateInvoiceLine(input: {
  productServiceId?: string;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  discountRate: string;
  taxCode: TaxCode;
}): InvoiceLine {
  const base = decimal(input.quantity).mul(decimal(input.unitPrice));
  const discount = base.mul(decimal(input.discountRate)).div(100);
  const net = base.minus(discount);
  const tax = net.mul(decimal(input.taxCode.rate)).div(100);
  const line: InvoiceLine = {
    id: nanoid(),
    productServiceId: input.productServiceId,
    description: input.description,
    quantity: quantity(input.quantity),
    unit: input.unit,
    unitPrice: money(input.unitPrice),
    discountRate: decimal(input.discountRate).toDecimalPlaces(2).toFixed(2),
    taxCodeId: input.taxCode.id,
    taxRate: decimal(input.taxCode.rate).toDecimalPlaces(2).toFixed(2),
    netAmount: money(net),
    taxAmount: money(tax),
    grossAmount: money(net.plus(tax))
  };
  return line;
}

export function calculateTotals(lines: InvoiceLine[]): Pick<Invoice, "subtotal" | "taxTotal" | "grandTotal"> {
  const subtotal = add(lines.map((line) => line.netAmount));
  const taxTotal = add(lines.map((line) => line.taxAmount));
  return {
    subtotal,
    taxTotal,
    grandTotal: money(decimal(subtotal).plus(decimal(taxTotal)))
  };
}

export function createInvoice(input: {
  companyId: string;
  contactId: string;
  type: Invoice["type"];
  number: string;
  issueDate: string;
  dueDate: string;
  lines: InvoiceLine[];
  createdBy: string;
}): Invoice {
  if (!input.lines.length) {
    throw new Error("Fatura en az bir satir icermelidir.");
  }
  const totals = calculateTotals(input.lines);
  return {
    id: nanoid(),
    companyId: input.companyId,
    contactId: input.contactId,
    type: input.type,
    number: input.number,
    issueDate: input.issueDate,
    dueDate: input.dueDate,
    status: "draft",
    lines: input.lines,
    ...totals,
    eDocumentStatus: "draft",
    createdBy: input.createdBy,
    createdAt: now()
  };
}

export function invoiceToJournalLines(invoice: Invoice, accounts: Account[]): JournalLine[] {
  const receivable = resolveAccountByCode(accounts, "120");
  const payable = resolveAccountByCode(accounts, "320");
  const sales = resolveAccountByCode(accounts, "600");
  const expense = resolveAccountByCode(accounts, "770");
  const vatReceivable = resolveAccountByCode(accounts, "191");
  const vatPayable = resolveAccountByCode(accounts, "391");

  if (invoice.type === "sales") {
    return [
      {
        id: nanoid(),
        accountId: receivable.id,
        contactId: invoice.contactId,
        debitAmount: invoice.grandTotal,
        creditAmount: "0.00",
        currency: "TRY",
        description: `${invoice.number} satis faturasi`
      },
      {
        id: nanoid(),
        accountId: sales.id,
        creditAmount: invoice.subtotal,
        debitAmount: "0.00",
        currency: "TRY",
        description: "Satis geliri"
      },
      {
        id: nanoid(),
        accountId: vatPayable.id,
        creditAmount: invoice.taxTotal,
        debitAmount: "0.00",
        currency: "TRY",
        description: "Hesaplanan KDV"
      }
    ];
  }

  return [
    {
      id: nanoid(),
      accountId: expense.id,
      contactId: invoice.contactId,
      debitAmount: invoice.subtotal,
      creditAmount: "0.00",
      currency: "TRY",
      description: `${invoice.number} alis/gider`
    },
    {
      id: nanoid(),
      accountId: vatReceivable.id,
      debitAmount: invoice.taxTotal,
      creditAmount: "0.00",
      currency: "TRY",
      description: "Indirilecek KDV"
    },
    {
      id: nanoid(),
      accountId: payable.id,
      contactId: invoice.contactId,
      debitAmount: "0.00",
      creditAmount: invoice.grandTotal,
      currency: "TRY",
      description: `${invoice.number} borc`
    }
  ];
}

export function nextInvoiceNumber(invoices: Invoice[], companyId: string, type: Invoice["type"]): string {
  const prefix = type === "sales" ? "SF" : type === "purchase" ? "AF" : "GF";
  const number = invoices.filter((invoice) => invoice.companyId === companyId && invoice.type === type).length + 1;
  return `${prefix}-${new Date().getFullYear()}-${String(number).padStart(6, "0")}`;
}
