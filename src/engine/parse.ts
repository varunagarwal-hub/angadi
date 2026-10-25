// Workbook → raw rows: sheet detection, header-row detection, flexible column matching (SPEC §4.1–4.2).
import * as XLSX from "xlsx";
import { ParseError, type AppField, type ParsedWorkbook } from "./types";
import { normalizeApplications, normalizeStores, normalizeTerritories } from "./normalize";

export type Cell = string | number | boolean | null;

export interface RawRow {
  rowNumber: number;
  cells: Cell[];
}

export interface RawSheet {
  name: string;
  headerRow: number; // 1-based
  headers: string[];
  rows: RawRow[];
}

export type AppColumn = AppField | "id";
export type TerritoryColumn = "id" | "city" | "state" | "pins" | "tier" | "slots" | "priority";
export type StoreColumn = "id" | "city" | "pin" | "opened";

export interface ColumnMap<F extends string> {
  fields: Partial<Record<F, number>>;
  /** Index of a combined "City · State · Pin code" style column. */
  combined: number | null;
}

/** Lowercase and strip everything except a–z0–9. */
export function normHeader(h: unknown): string {
  return String(h ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function cellText(c: Cell | undefined): string {
  if (c === null || c === undefined) return "";
  if (typeof c === "number") return Number.isInteger(c) ? String(c) : String(c);
  return String(c).trim();
}

function findSheet(wb: XLSX.WorkBook, needle: string, fallbackIndex: number, used: Set<string>): string | null {
  const byName = wb.SheetNames.find((n) => n.toLowerCase().includes(needle) && !used.has(n));
  if (byName) return byName;
  const byPos = wb.SheetNames[fallbackIndex];
  if (byPos && !used.has(byPos)) return byPos;
  return null;
}

function readSheet(wb: XLSX.WorkBook, name: string, headerPattern: RegExp): RawSheet | null {
  const ws = wb.Sheets[name];
  if (!ws) return null;
  const rows = XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, raw: true, defval: null, blankrows: true });
  let headerIdx = -1;
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    if ((rows[i] ?? []).some((c) => headerPattern.test(String(c ?? "")))) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return { name, headerRow: 0, headers: [], rows: [] };
  const headers = (rows[headerIdx] ?? []).map((h) => String(h ?? "").trim());
  const out: RawRow[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const cells = rows[i] ?? [];
    if (!cells.some((c) => c !== null && String(c).trim() !== "")) continue;
    out.push({ rowNumber: i + 1, cells });
  }
  return { name, headerRow: headerIdx + 1, headers, rows: out };
}

export function mapAppColumns(headers: string[]): ColumnMap<AppColumn> {
  const fields: Partial<Record<AppColumn, number>> = {};
  let combined: number | null = null;
  const set = (f: AppColumn, i: number) => {
    if (fields[f] === undefined) fields[f] = i;
  };
  headers.forEach((raw, i) => {
    const h = normHeader(raw);
    if (!h) return;
    if (h.includes("applicationid") || h === "appid" || h === "id") return set("id", i);
    if (h.includes("city") && h.includes("pin")) {
      if (combined === null) combined = i;
      return;
    }
    if (h.includes("investment") || h.includes("capital")) return set("investmentLakh", i);
    if (h.includes("experience")) return set("experienceYears", i);
    if (h.includes("business")) return set("business", i);
    if (h.includes("size") || h.includes("sqft") || h.includes("area")) return set("sizeSqft", i);
    if (h.includes("spaceavailable") || h.includes("space")) return set("space", i);
    if (h.includes("floor")) return set("floor", i);
    if (h.includes("target") || h.includes("launch")) return set("targetMonths", i);
    if (h.includes("language")) return set("language", i);
    if (h.includes("note")) return set("notes", i);
    if (h.includes("name")) return set("name", i);
    if (h.includes("city")) return set("city", i);
    if (h.includes("state")) return set("state", i);
    if (h.includes("pin")) return set("pin", i);
  });
  return { fields, combined };
}

export function mapTerritoryColumns(headers: string[]): ColumnMap<TerritoryColumn> {
  const fields: Partial<Record<TerritoryColumn, number>> = {};
  let combined: number | null = null;
  const set = (f: TerritoryColumn, i: number) => {
    if (fields[f] === undefined) fields[f] = i;
  };
  headers.forEach((raw, i) => {
    const h = normHeader(raw);
    if (!h) return;
    if (h.includes("territoryid") || h === "id") return set("id", i);
    if (h.includes("pin")) return set("pins", i);
    if (h.includes("tier")) return set("tier", i);
    if (h.includes("slot")) return set("slots", i);
    if (h.includes("priority")) return set("priority", i);
    if (h.includes("city") && h.includes("state")) {
      if (combined === null) combined = i;
      return;
    }
    if (h.includes("city")) return set("city", i);
    if (h.includes("state")) return set("state", i);
  });
  return { fields, combined };
}

export function mapStoreColumns(headers: string[]): ColumnMap<StoreColumn> {
  const fields: Partial<Record<StoreColumn, number>> = {};
  let combined: number | null = null;
  const set = (f: StoreColumn, i: number) => {
    if (fields[f] === undefined) fields[f] = i;
  };
  headers.forEach((raw, i) => {
    const h = normHeader(raw);
    if (!h) return;
    if (h.includes("storeid") || h === "id") return set("id", i);
    if (h.includes("city") && h.includes("pin")) {
      if (combined === null) combined = i;
      return;
    }
    if (h.includes("pin")) return set("pin", i);
    if (h.includes("city")) return set("city", i);
    if (h.includes("opened") || h.includes("year")) return set("opened", i);
  });
  return { fields, combined };
}

const APP_REQUIRED: { label: string; ok: (m: ColumnMap<AppColumn>) => boolean }[] = [
  { label: "Application ID", ok: (m) => m.fields.id !== undefined },
  { label: "Applicant name", ok: (m) => m.fields.name !== undefined },
  { label: "City", ok: (m) => m.fields.city !== undefined || m.combined !== null },
  { label: "Pin code", ok: (m) => m.fields.pin !== undefined || m.combined !== null },
  { label: "Investment capacity (₹ lakh)", ok: (m) => m.fields.investmentLakh !== undefined },
  { label: "Space available", ok: (m) => m.fields.space !== undefined },
];

const TERRITORY_REQUIRED: { label: string; ok: (m: ColumnMap<TerritoryColumn>) => boolean }[] = [
  { label: "Territory ID", ok: (m) => m.fields.id !== undefined },
  { label: "Pin codes covered", ok: (m) => m.fields.pins !== undefined },
  { label: "Open slots", ok: (m) => m.fields.slots !== undefined },
];

export function readWorkbookBuffer(buf: ArrayBuffer | Uint8Array): XLSX.WorkBook {
  try {
    return XLSX.read(buf, { type: "array" });
  } catch (e) {
    throw new ParseError("We couldn't open this file. Please upload an Excel workbook (.xlsx).", { kind: "unreadable" });
  }
}

/** Full pipeline: bytes → typed, normalised workbook. Throws ParseError with a friendly message. */
export function parseWorkbook(buf: ArrayBuffer | Uint8Array): ParsedWorkbook {
  const wb = readWorkbookBuffer(buf);
  if (!wb.SheetNames.length) {
    throw new ParseError("This workbook has no sheets.", { kind: "no_sheet" });
  }
  const used = new Set<string>();
  const appName = findSheet(wb, "application", 0, used);
  if (!appName) throw new ParseError("We couldn't find an Applications sheet.", { kind: "no_sheet" });
  used.add(appName);
  const terName = findSheet(wb, "territor", 1, used);
  if (!terName) throw new ParseError("We couldn't find a Territories sheet.", { kind: "no_sheet" });
  used.add(terName);
  const storeName = findSheet(wb, "existing", 2, used);

  const appSheet = readSheet(wb, appName, /application\s*id/i)!;
  const appMap = mapAppColumns(appSheet.headers);
  const appMissing = APP_REQUIRED.filter((r) => !r.ok(appMap)).map((r) => r.label);
  if (appMissing.length) {
    throw new ParseError(`The "${appName}" sheet is missing ${appMissing.length === 1 ? "a column we need" : "columns we need"}.`, {
      kind: "missing_columns",
      sheet: appName,
      found: appSheet.headers.filter(Boolean),
      missing: appMissing,
    });
  }

  const terSheet = readSheet(wb, terName, /territory\s*id/i)!;
  const terMap = mapTerritoryColumns(terSheet.headers);
  const terMissing = TERRITORY_REQUIRED.filter((r) => !r.ok(terMap)).map((r) => r.label);
  if (terMissing.length) {
    throw new ParseError(`The "${terName}" sheet is missing ${terMissing.length === 1 ? "a column we need" : "columns we need"}.`, {
      kind: "missing_columns",
      sheet: terName,
      found: terSheet.headers.filter(Boolean),
      missing: terMissing,
    });
  }

  const storeSheet = storeName ? readSheet(wb, storeName, /store\s*id/i) : null;

  const apps = normalizeApplications(appSheet, appMap);
  const ters = normalizeTerritories(terSheet, terMap);
  const stores = normalizeStores(storeSheet, storeSheet ? mapStoreColumns(storeSheet.headers) : null);

  if (apps.applications.length === 0) {
    throw new ParseError(
      apps.example
        ? "This file only has the template's example row (APP-001 Ravi Kumar). Add applicants from row 4 of the Applications sheet and upload again."
        : "We found no applications in this file. Add applicants from row 4 of the Applications sheet and upload again.",
      { kind: "no_rows", sheet: appName },
    );
  }

  const notes: string[] = [...apps.notes, ...ters.notes, ...stores.notes];
  if (ters.territories.length === 0) notes.push("No territories were found, so every applicant is outside our expansion areas for now.");
  return {
    applications: apps.applications,
    territories: ters.territories,
    stores: stores.stores,
    storesSource: stores.source,
    exampleApplication: apps.example,
    exampleTerritory: ters.example,
    skipped: [...apps.skipped, ...ters.skipped, ...stores.skipped],
    sheets: { applications: appName, territories: terName, stores: storeName },
    notes,
  };
}
