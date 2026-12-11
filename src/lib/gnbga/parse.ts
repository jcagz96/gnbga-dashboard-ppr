export type Movement = {
  date: string; // ISO yyyy-mm-dd
  account: string;
  assetClass: string;
  fund: string;
  operation: string;
  units: number;
  unitValue: number;
  amount: number;
  unitBalance: number;
  valuation: number;
};

function decode(buffer: Buffer): string {
  if (buffer[0] === 0xff && buffer[1] === 0xfe) return buffer.subarray(2).toString("utf16le");
  // UTF-16LE without BOM: ASCII characters are followed by NUL bytes.
  if (buffer.length > 1 && buffer[1] === 0x00) return buffer.toString("utf16le");
  const utf8 = buffer.toString("utf8");
  return utf8.includes("\uFFFD") ? buffer.toString("latin1") : utf8.replace(/^\uFEFF/, "");
}

/** Parses Portuguese-formatted numbers such as "1.473,07" or "5,5743". */
export function parsePtNumber(value: string | undefined): number {
  if (!value) return 0;
  const cleaned = value.replace(/[\s€]/g, "");
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function parsePtDate(value: string): string {
  const m = value.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return value.trim();
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

/**
 * The GNBGA "ListagemMovimentos.xls" export is a UTF-16LE tab-separated file with the header:
 * Data | Carteira | Classe | Fundo | Operação | Nº UPs | Valor UP | Valor | Saldo Ups | Valorização
 */
export function parseMovementsExport(buffer: Buffer): Movement[] {
  const lines = decode(buffer)
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const header = lines[0].split("\t").map((h) => h.trim().toLowerCase());
  if (!header[0]?.startsWith("data")) {
    throw new Error("Unexpected Excel format: header row not found.");
  }

  return lines
    .slice(1)
    .map((line) => line.split("\t"))
    .filter((c) => /\d/.test(c[0] ?? ""))
    .map((c) => ({
      date: parsePtDate(c[0]),
      account: (c[1] ?? "").trim(),
      assetClass: (c[2] ?? "").trim(),
      fund: (c[3] ?? "").trim(),
      operation: (c[4] ?? "").trim(),
      units: parsePtNumber(c[5]),
      unitValue: parsePtNumber(c[6]),
      amount: parsePtNumber(c[7]),
      unitBalance: parsePtNumber(c[8]),
      valuation: parsePtNumber(c[9]),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
