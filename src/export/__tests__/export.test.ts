import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { buildWorkbook } from "../exportXlsx";
import { runEngine, toEngineInput } from "../../engine/run";
import { stress } from "../../engine/__tests__/helpers";

describe("Excel export", () => {
  it("has Decisions, Onboarding plans and Change log, one decision row per application", () => {
    const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
    const wb = buildWorkbook(r, [], "Shaakhe_stress_test.xlsx");
    expect(wb.SheetNames).toEqual(["Decisions", "Onboarding plans", "Change log"]);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets.Decisions);
    expect(rows).toHaveLength(35);
    const app7 = rows.find((x) => x["Application ID"] === "APP-007")!;
    expect(app7.Decision).toBe("On hold");
    expect(String(app7["What would change this"])).toMatch(/Confirm whether the space exists/);
    const plans = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets["Onboarding plans"]);
    expect(plans.some((p) => p.Item === "Opening day")).toBe(true);
    // Round trip through bytes, as the download does.
    const bytes = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    expect(XLSX.read(bytes, { type: "array" }).SheetNames).toHaveLength(3);
  });
});
