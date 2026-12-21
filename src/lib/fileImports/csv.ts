import Papa from "papaparse";

export type CsvTable = {
  /** Cell text by column name. A repeated column name keeps its first occurrence; see `all`. */
  rows: Record<string, string>[];
  /** Every column with a given name, in order, for exports that repeat names (Strava). */
  all: (row: Record<string, string>, name: string) => string[];
  delimiter: string;
};

/**
 * Parses CSV whose delimiter may be a comma or a semicolon (Oura's newer
 * exports use semicolons). Header names are trimmed. Repeated header names are
 * kept apart, as "Name", "Name#2", "Name#3".
 */
export function parseCsv(text: string): CsvTable {
  const firstLine = text.slice(0, text.indexOf("\n") === -1 ? undefined : text.indexOf("\n"));
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { delimiter, skipEmptyLines: "greedy" });
  const [header = [], ...body] = parsed.data;
  const seen = new Map<string, number>();
  const names = header.map((cell) => {
    const name = cell.trim();
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return n === 1 ? name : `${name}#${n}`;
  });
  const rows = body.map((cells) => Object.fromEntries(names.map((name, i) => [name, (cells[i] ?? "").trim()])));
  const all = (row: Record<string, string>, name: string) =>
    Array.from({ length: seen.get(name) ?? 0 }, (_, i) => row[i === 0 ? name : `${name}#${i + 1}`] ?? "");
  return { rows, all, delimiter };
}

/** Reads a number cell. Empty, "null" and "None" are null. In a semicolon file "62,5" is 62.5. */
export function cellNumber(value: string | undefined, delimiter = ","): number | null {
  if (value === undefined) return null;
  let text = value.trim();
  if (!text || /^(null|none|nan)$/i.test(text)) return null;
  if (delimiter === ";" && /^-?\d+,\d+$/.test(text)) text = text.replace(",", ".");
  else text = text.replace(/,(?=\d{3}(\D|$))/g, "");
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}
