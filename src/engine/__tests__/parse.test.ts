import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseWorkbook } from "../parse";
import { parseNumber, parsePin, parsePinList, parseCity, parseFloor, parseSpace, parseLanguage } from "../normalize";
import { ParseError } from "../types";
import { loadFile, stress } from "./helpers";

function wbBytes(sheets: Record<string, unknown[][]>): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
}

const APP_HEADERS = [
  "Application ID", "Applicant name", "City", "State", "Pin code", "Investment capacity (₹ lakh)", "Retail experience (years)",
  "Current / past business", "Space available", "Space size (sq ft)", "Floor", "Target launch (months)", "Preferred language", "Notes from applicant",
];
const TER_HEADERS = ["Territory ID", "City", "State", "Pin codes covered", "City tier", "Open slots", "Priority"];

describe("stress file parsing", () => {
  const wb = stress();
  const byId = Object.fromEntries(wb.applications.map((a) => [a.id, a]));

  it("finds the three sheets and ignores the extra ones", () => {
    expect(wb.sheets).toEqual({ applications: "Applications", territories: "Territories", stores: "Existing stores" });
  });

  it("excludes the template example row APP-001 by default", () => {
    expect(wb.exampleApplication?.id).toBe("APP-001");
    expect(byId["APP-001"]).toBeUndefined();
    expect(wb.applications).toHaveLength(35);
  });

  it("excludes the template example territory, so TER-01 is Bengaluru", () => {
    expect(wb.exampleTerritory?.city).toBe("Mysuru");
    const ter01 = wb.territories.filter((t) => t.id === "TER-01");
    expect(ter01).toHaveLength(1);
    expect(ter01[0].city).toBe("Bengaluru");
    expect(wb.territories).toHaveLength(9);
  });

  it("reads APP-029's messy values", () => {
    const a = byId["APP-029"];
    expect(a.investmentLakh).toBe(35);
    expect(a.experienceYears).toBe(3);
    expect(a.sizeSqft).toBe(400);
    expect(a.targetMonths).toBe(1);
    expect(a.parseIssues.map((i) => i.code)).toContain("TARGET_ASAP");
    expect(a.raw.investmentLakh).toBe("35 lakhs");
  });

  it("reads TER-08's numeric pin as text", () => {
    const t = wb.territories.find((t) => t.id === "TER-08")!;
    expect(t.pins).toEqual(["572101"]);
    expect(t.tier).toBe(3);
  });

  it("splits territory pins with and without spaces", () => {
    const t2 = wb.territories.find((t) => t.id === "TER-02")!;
    expect(t2.pins).toEqual(["560034", "560030", "560041", "560004", "560076"]);
  });

  it("keeps TER-09's zero slots", () => {
    expect(wb.territories.find((t) => t.id === "TER-09")!.openSlots).toBe(0);
  });

  it("accepts a lower-case language", () => {
    expect(byId["APP-033"].language).toBe("Kannada");
  });

  it("leaves a blank pin as null and a negative investment as a number", () => {
    expect(byId["APP-030"].pin).toBeNull();
    expect(byId["APP-031"].investmentLakh).toBe(-5);
  });

  it("uses the file's existing stores", () => {
    expect(wb.storesSource).toBe("file");
    expect(wb.stores.map((s) => s.pin)).toContain("560038");
    expect(wb.stores).toHaveLength(10);
  });
});

describe("sample file", () => {
  it("parses without errors", () => {
    const wb = parseWorkbook(loadFile("sample_applications.xlsx"));
    expect(wb.applications.length).toBeGreaterThan(30);
    expect(wb.territories.length).toBe(9);
  });
});

describe("blank template", () => {
  it("gives a friendly no-applications error", () => {
    try {
      parseWorkbook(loadFile("Case1_Franchise_Test_Data_Format.xlsx"));
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(ParseError);
      expect((e as ParseError).detail.kind).toBe("no_rows");
    }
  });
});

describe("bad files", () => {
  it("lists missing columns instead of crashing", () => {
    const bytes = wbBytes({
      Applications: [["Application ID", "Applicant name", "City"], ["APP-1", "A", "Mysuru"]],
      Territories: [TER_HEADERS, ["TER-1", "Mysuru", "Karnataka", "570001", "Tier 2", 1, "High"]],
    });
    try {
      parseWorkbook(bytes);
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(ParseError);
      const d = (e as ParseError).detail;
      expect(d.kind).toBe("missing_columns");
      expect(d.missing).toEqual(expect.arrayContaining(["Pin code", "Investment capacity (₹ lakh)", "Space available"]));
      expect(d.found).toContain("City");
    }
  });

  it("rejects a non-Excel file politely", () => {
    expect(() => parseWorkbook(new TextEncoder().encode("hello, this is not excel"))).toThrow();
  });

  it("handles a combined 'City · State · Pin code' column and missing existing stores", () => {
    const headers = ["Application ID", "Applicant name", "City · State · Pin code", ...APP_HEADERS.slice(5)];
    const bytes = wbBytes({
      Applications: [
        ["Applications"],
        headers,
        ["APP-101", "Asha", "Mysore · Karnataka · 570004", "₹30 L", "2-4 yrs", "Runs a shop", "rented", "350 sq ft", "GF", "asap", "ಕನ್ನಡ", ""],
      ],
      Territories: [["Territories"], ["Territory ID", "City · State", "Pin codes covered", "City tier", "Open slots", "Priority"], ["TER-1", "Mysuru · Karnataka", "570004; 570020", "T2", 1, "high"]],
    });
    const wb = parseWorkbook(bytes);
    const a = wb.applications[0];
    expect(a.city).toBe("Mysuru");
    expect(a.pin).toBe("570004");
    expect(a.state).toBe("Karnataka");
    expect(a.investmentLakh).toBe(30);
    expect(a.experienceYears).toBe(2);
    expect(a.parseIssues.map((i) => i.code)).toEqual(expect.arrayContaining(["RANGE_TAKEN_LOW", "TARGET_ASAP", "CITY_ALIAS"]));
    expect(a.space).toBe("Rented");
    expect(a.floor).toBe("Ground");
    expect(a.language).toBe("Kannada");
    expect(wb.territories[0].city).toBe("Mysuru");
    expect(wb.territories[0].pins).toEqual(["570004", "570020"]);
    expect(wb.storesSource).toBe("builtin");
    expect(wb.stores).toHaveLength(10);
  });

  it("renames a duplicate application ID and flags it", () => {
    const row = ["APP-5", "B", "Mysuru", "Karnataka", 570004, 30, 2, "", "Rented", 400, "Ground", 3, "English", ""];
    const bytes = wbBytes({
      Applications: [APP_HEADERS, row, ["APP-5", "C", "Mysuru", "Karnataka", 570020, 30, 2, "", "Rented", 400, "Ground", 3, "English", ""]],
      Territories: [TER_HEADERS, ["TER-1", "Mysuru", "Karnataka", "570004", "Tier 2", 1, "High"]],
    });
    const wb = parseWorkbook(bytes);
    expect(wb.applications.map((a) => a.id)).toEqual(["APP-5", "APP-5#row3"]);
    expect(wb.applications[1].parseIssues[0].code).toBe("DUPLICATE_ID");
  });
});

describe("value parsers", () => {
  it("parses numbers", () => {
    expect(parseNumber("₹ 40,00,000", "investmentLakh", "x").value).toBe(4000000);
    expect(parseNumber("about 35 lakh", "investmentLakh", "x").value).toBe(35);
    expect(parseNumber("1.2 crore", "investmentLakh", "x").value).toBe(120);
    expect(parseNumber("6-8", "experienceYears", "x").value).toBe(6);
    expect(parseNumber("-5", "investmentLakh", "x").value).toBe(-5);
    expect(parseNumber("lots", "investmentLakh", "x").unreadable).toBe(true);
  });
  it("parses pins", () => {
    expect(parsePin(570001)).toBe("570001");
    expect(parsePin("570001.0")).toBe("570001");
    expect(parsePin("5700")).toBeNull();
    expect(parsePinList("560034,560030;560041 / 12")).toEqual({ pins: ["560034", "560030", "560041"], dropped: ["12"] });
  });
  it("parses enums and aliases", () => {
    expect(parseCity("Bangalore")).toBe("Bengaluru");
    expect(parseCity("hubli")).toBe("Hubballi-Dharwad");
    expect(parseCity("Chennai")).toBeNull();
    expect(parseFloor("1st floor")).toBe("Upper");
    expect(parseFloor("Mall")).toBe("Mall unit");
    expect(parseSpace("not yet")).toBe("Not yet identified");
    expect(parseSpace("Own")).toBe("Owned");
    expect(parseLanguage("हिंदी")).toBe("Hindi");
  });
});

describe("values typed in words or as years", () => {
  it("reads English number words", async () => {
    const { parseNumber, numberWordsToDigits } = await import("../normalize");
    expect(parseNumber("twenty lakh", "investmentLakh", "Investment").value).toBe(20);
    expect(parseNumber("twenty five lakh", "investmentLakh", "Investment").value).toBe(25);
    expect(parseNumber("twelve", "experienceYears", "Experience").value).toBe(12);
    expect(parseNumber("one hundred and fifty", "sizeSqft", "Size").value).toBe(150);
    expect(numberWordsToDigits("owned and rented")).toBe("owned and rented");
    expect(parseNumber("often", "experienceYears", "Experience").unreadable).toBe(true);
  });
});
