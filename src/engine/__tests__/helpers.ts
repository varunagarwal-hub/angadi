import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseWorkbook } from "../parse";
import type { ParsedWorkbook } from "../types";

export const DATA = resolve(__dirname, "../../../data");

export function loadFile(name: string): Uint8Array {
  return new Uint8Array(readFileSync(resolve(DATA, name)));
}

let stressCache: ParsedWorkbook | null = null;
export function stress(): ParsedWorkbook {
  if (!stressCache) stressCache = parseWorkbook(loadFile("Shaakhe_stress_test.xlsx"));
  // Return a deep copy so tests can't affect each other.
  return structuredClone(stressCache);
}
