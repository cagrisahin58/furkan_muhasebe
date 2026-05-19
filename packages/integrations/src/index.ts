import { nanoid } from "nanoid";
import type { IntegrationEvent, Invoice } from "@furkan/shared";

export interface EDocumentAdapter {
  provider: string;
  createDocument(invoice: Invoice): Promise<EDocumentDocument>;
  validateDocument(document: EDocumentDocument): Promise<EDocumentValidation>;
  sendDocument(document: EDocumentDocument): Promise<EDocumentSendResult>;
  getStatus(providerDocumentId: string): Promise<EDocumentStatusResult>;
  cancelDocument(providerDocumentId: string, reason: string): Promise<EDocumentStatusResult>;
  downloadXml(providerDocumentId: string): Promise<string>;
  downloadPdf(providerDocumentId: string): Promise<Uint8Array>;
  syncUserList(): Promise<{ syncedAt: string; users: number }>;
}

export interface EDocumentDocument {
  id: string;
  provider: string;
  invoiceId: string;
  ublVersion: string;
  xml: string;
  summary: Record<string, unknown>;
}

export interface EDocumentValidation {
  ok: boolean;
  errors: string[];
}

export interface EDocumentSendResult {
  providerDocumentId: string;
  status: "queued" | "sent";
  message: string;
}

export interface EDocumentStatusResult {
  providerDocumentId: string;
  status: "queued" | "sent" | "accepted" | "rejected" | "cancelled" | "error";
  message: string;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly code: string
  ) {
    super(message);
  }
}

export class MockEDocumentAdapter implements EDocumentAdapter {
  readonly provider = "mock-sandbox";
  private statuses = new Map<string, EDocumentStatusResult>();
  private documents = new Map<string, EDocumentDocument>();

  async createDocument(invoice: Invoice): Promise<EDocumentDocument> {
    const document: EDocumentDocument = {
      id: nanoid(),
      provider: this.provider,
      invoiceId: invoice.id,
      ublVersion: "UBL-TR-MOCK-2.1",
      xml: this.toXml(invoice),
      summary: {
        invoiceNumber: invoice.number,
        type: invoice.type,
        total: invoice.grandTotal,
        tax: invoice.taxTotal
      }
    };
    this.documents.set(document.id, document);
    return document;
  }

  async validateDocument(document: EDocumentDocument): Promise<EDocumentValidation> {
    const errors: string[] = [];
    if (!document.xml.includes("<Invoice")) errors.push("XML Invoice kok elemani bulunamadi.");
    if (!document.xml.includes("<UBLVersionID>")) errors.push("UBL surum bilgisi eksik.");
    return { ok: errors.length === 0, errors };
  }

  async sendDocument(document: EDocumentDocument): Promise<EDocumentSendResult> {
    const providerDocumentId = `MOCK-${document.id}`;
    const result: EDocumentStatusResult = {
      providerDocumentId,
      status: "sent",
      message: "Mock sandbox belgeyi kabul kuyruğuna aldı."
    };
    this.statuses.set(providerDocumentId, result);
    this.documents.set(providerDocumentId, document);
    return {
      providerDocumentId,
      status: "sent",
      message: result.message
    };
  }

  async getStatus(providerDocumentId: string): Promise<EDocumentStatusResult> {
    const current = this.statuses.get(providerDocumentId);
    if (!current) {
      throw new ProviderError("Belge provider tarafinda bulunamadi.", this.provider, "NOT_FOUND");
    }
    if (current.status === "sent") {
      const accepted = {
        ...current,
        status: "accepted" as const,
        message: "Mock sandbox belgeyi kabul etti."
      };
      this.statuses.set(providerDocumentId, accepted);
      return accepted;
    }
    return current;
  }

  async cancelDocument(providerDocumentId: string, reason: string): Promise<EDocumentStatusResult> {
    if (!this.statuses.has(providerDocumentId)) {
      throw new ProviderError("Iptal edilecek belge bulunamadi.", this.provider, "NOT_FOUND");
    }
    const result = {
      providerDocumentId,
      status: "cancelled" as const,
      message: `Mock iptal edildi: ${reason}`
    };
    this.statuses.set(providerDocumentId, result);
    return result;
  }

  async downloadXml(providerDocumentId: string): Promise<string> {
    const document = this.documents.get(providerDocumentId);
    if (!document) throw new ProviderError("XML bulunamadi.", this.provider, "NOT_FOUND");
    return document.xml;
  }

  async downloadPdf(providerDocumentId: string): Promise<Uint8Array> {
    const bytes = new TextEncoder().encode(`Mock PDF placeholder for ${providerDocumentId}`);
    return bytes;
  }

  async syncUserList(): Promise<{ syncedAt: string; users: number }> {
    return { syncedAt: new Date().toISOString(), users: 3 };
  }

  toEvent(document: EDocumentDocument, action: string, status: IntegrationEvent["status"], message: string): IntegrationEvent {
    return {
      id: nanoid(),
      companyId: "unknown",
      provider: this.provider,
      resourceType: "invoice",
      resourceId: document.invoiceId,
      action,
      status,
      message,
      payloadSummary: document.summary,
      createdAt: new Date().toISOString()
    };
  }

  private toXml(invoice: Invoice): string {
    const lines = invoice.lines
      .map(
        (line, index) => `
    <InvoiceLine>
      <ID>${index + 1}</ID>
      <InvoicedQuantity unitCode="${line.unit}">${line.quantity}</InvoicedQuantity>
      <LineExtensionAmount currencyID="TRY">${line.netAmount}</LineExtensionAmount>
      <Item><Name>${escapeXml(line.description)}</Name></Item>
      <Price><PriceAmount currencyID="TRY">${line.unitPrice}</PriceAmount></Price>
    </InvoiceLine>`
      )
      .join("");
    return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <UBLVersionID>2.1</UBLVersionID>
  <CustomizationID>TR1.2</CustomizationID>
  <ID>${escapeXml(invoice.number)}</ID>
  <IssueDate>${invoice.issueDate}</IssueDate>
  <DocumentCurrencyCode>TRY</DocumentCurrencyCode>
  ${lines}
  <LegalMonetaryTotal>
    <LineExtensionAmount currencyID="TRY">${invoice.subtotal}</LineExtensionAmount>
    <TaxInclusiveAmount currencyID="TRY">${invoice.grandTotal}</TaxInclusiveAmount>
  </LegalMonetaryTotal>
</Invoice>`;
  }
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
