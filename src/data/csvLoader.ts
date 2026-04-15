import Papa from "papaparse";

export type ParseResult<Row> = { ok: true; rows: Row[] } | { ok: false; error: string };

function parseCsv(text: string, fileLabel: string): Record<string, unknown>[] {
  const res = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  if (res.errors.length) {
    const first = res.errors[0];
    throw new Error(`${fileLabel}: ${first.message} (row ${first.row})`);
  }
  return res.data.filter((row) => Object.values(row).some((v) => v !== "" && v != null));
}

export async function fetchText(url: string): Promise<string> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Failed to load ${url}: ${r.status}`);
  return r.text();
}

export async function loadCsvFile<T>(
  baseUrl: string,
  filename: string,
  label: string,
): Promise<ParseResult<T>> {
  try {
    const text = await fetchText(`${baseUrl}/${filename}`);
    const rows = parseCsv(text, label);
    return { ok: true, rows: rows as T[] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
