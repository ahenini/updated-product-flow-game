/**
 * Pack workshop CSVs (data_templates/*.csv) into one multi-sheet .xlsx, or unpack back.
 * Usage:
 *   npm run data:pack [-- --out path/to/workbook.xlsx]
 *   npm run data:unpack [-- --in path/to/workbook.xlsx] [--public]
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import Papa from "papaparse";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..");
const dataDir = join(projectRoot, "data_templates");
const defaultWorkbookPath = join(dataDir, "workshop_data.xlsx");

/** Same order as src/data/loadScenarioBundle.ts */
const DATA_FILES = [
  "scenario_config.csv",
  "skus.csv",
  "market_pulse.csv",
  "trend_pills.csv",
  "partner_comments.csv",
  "sales_defaults.csv",
  "historical_demand.csv",
  "planning_seed.csv",
  "comparison_snapshot.csv",
  "comparison_curves.csv",
];

function sheetNameFromCsv(filename) {
  return filename.replace(/\.csv$/i, "");
}

/** @param {ExcelJS.Cell} cell */
function cellToString(cell) {
  if (!cell) return "";
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("richText" in v && Array.isArray(v.richText)) {
      return v.richText.map((t) => (t && t.text ? t.text : "")).join("");
    }
    if ("result" in v && v.result != null) return String(v.result);
  }
  return String(v);
}

function parseArgs(argv) {
  const rest = [...argv];
  let cmd = "pack";
  if (rest[0] === "pack" || rest[0] === "unpack") {
    cmd = rest.shift();
  }
  let outPath = defaultWorkbookPath;
  let inPath = defaultWorkbookPath;
  let syncPublic = false;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--public") syncPublic = true;
    else if (a === "--out") outPath = rest[++i];
    else if (a === "--in") inPath = rest[++i];
    else if (a === "--help" || a === "-h") {
      console.log(`Usage:
  node scripts/data-workbook.mjs [pack|unpack] [options]

pack   — build workbook from data_templates/*.csv
unpack — write CSVs from workbook

Options:
  --out <path>   Output .xlsx (pack only). Default: data_templates/workshop_data.xlsx
  --in <path>    Input .xlsx (unpack only). Default: data_templates/workshop_data.xlsx
  --public       After unpack, copy CSVs to public/data/
`);
      process.exit(0);
    }
  }
  return { cmd, outPath, inPath, syncPublic };
}

async function pack(outPath) {
  const workbook = new ExcelJS.Workbook();
  for (const filename of DATA_FILES) {
    const text = readFileSync(join(dataDir, filename), "utf8");
    const parsed = Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });
    const fields = parsed.meta.fields ?? [];
    const sheetName = sheetNameFromCsv(filename);
    const ws = workbook.addWorksheet(sheetName);
    ws.addRow(fields);
    for (const row of parsed.data) {
      const rec = row && typeof row === "object" ? row : {};
      ws.addRow(fields.map((f) => {
        const val = rec[f];
        return val === undefined || val === null ? "" : val;
      }));
    }
  }
  await workbook.xlsx.writeFile(outPath);
  console.log(`Wrote ${outPath}`);
}

function sheetToObjects(worksheet) {
  const headerRow = worksheet.getRow(1);
  const maxCol = Math.max(headerRow.cellCount, headerRow.actualCellCount, 1);
  const headers = [];
  for (let c = 1; c <= maxCol; c++) {
    headers.push(cellToString(headerRow.getCell(c)).trim());
  }
  while (headers.length && headers[headers.length - 1] === "") {
    headers.pop();
  }
  if (headers.length === 0) return [];

  const objects = [];
  for (let r = 2; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const obj = {};
    let hasValue = false;
    for (let c = 1; c <= headers.length; c++) {
      const key = headers[c - 1];
      const val = cellToString(row.getCell(c));
      obj[key] = val;
      if (val !== "") hasValue = true;
    }
    if (hasValue) objects.push(obj);
  }
  return { headers, objects };
}

async function unpack(inPath, syncPublic) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(inPath);

  for (const filename of DATA_FILES) {
    const sheetName = sheetNameFromCsv(filename);
    const ws = workbook.getWorksheet(sheetName);
    if (!ws) {
      throw new Error(`Workbook is missing sheet "${sheetName}" (expected from ${filename}).`);
    }
    const { headers, objects } = sheetToObjects(ws);
    if (headers.length === 0) {
      throw new Error(`Sheet "${sheetName}" has no header row.`);
    }
    const csv = Papa.unparse(objects, {
      columns: headers,
      newline: "\n",
    });
    const outFile = join(dataDir, filename);
    const body = csv.endsWith("\n") ? csv : `${csv}\n`;
    writeFileSync(outFile, body, "utf8");
    console.log(`Wrote ${outFile}`);
  }

  if (syncPublic) {
    const publicData = join(projectRoot, "public", "data");
    mkdirSync(publicData, { recursive: true });
    for (const filename of DATA_FILES) {
      const src = join(dataDir, filename);
      const dest = join(publicData, filename);
      copyFileSync(src, dest);
      console.log(`Copied to ${dest}`);
    }
  }
}

const { cmd, outPath, inPath, syncPublic } = parseArgs(process.argv.slice(2));

try {
  if (cmd === "pack") {
    await pack(outPath);
  } else {
    await unpack(inPath, syncPublic);
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
