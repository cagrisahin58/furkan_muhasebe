import ExcelJS from "exceljs";

export type ExportFormat = "csv" | "xlsx" | "pdf";

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0] ?? {});
  const body = rows.map((row) => headers.map((header) => escapeCsv(row[header])).join(","));
  return [headers.join(","), ...body].join("\n");
}

export async function toXlsx(rows: Record<string, unknown>[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Furkan Muhasebe";
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet("Rapor");
  const headers = Object.keys(rows[0] ?? {});
  worksheet.columns = headers.map((header) => ({ header, key: header, width: Math.max(14, header.length + 2) }));
  for (const row of rows) worksheet.addRow(row);
  worksheet.getRow(1).font = { bold: true };
  const output = await workbook.xlsx.writeBuffer();
  return Buffer.from(output);
}

export function toPdfLikeBuffer(title: string, rows: Record<string, unknown>[]): Buffer {
  const lines = [
    title,
    "=".repeat(title.length),
    "",
    ...rows.map((row) => Object.entries(row).map(([key, value]) => `${key}: ${String(value)}`).join(" | "))
  ];
  return Buffer.from(lines.join("\n"), "utf8");
}

function escapeCsv(value: unknown): string {
  const text = String(value ?? "");
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}
