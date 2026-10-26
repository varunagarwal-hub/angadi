// Builds extra workbooks for the browser tests in test-files/ (not committed):
// a big clean file, a very messy file, a file with headers in another case and blank rows, and a non-Excel file.
import * as XLSX from "xlsx";
import { mkdirSync, writeFileSync } from "node:fs";

mkdirSync("test-files", { recursive: true });
let s = 42;
const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = (xs) => xs[Math.floor(r() * xs.length)];
const cities = [["Bengaluru", "560"], ["Mysuru", "570"], ["Mangaluru", "575"], ["Hubballi-Dharwad", "580"], ["Belagavi", "590"]];
const ah = ["Application ID", "Applicant name", "City", "State", "Pin code", "Investment capacity (₹ lakh)", "Retail experience (years)", "Current / past business", "Space available", "Space size (sq ft)", "Floor", "Target launch (months)", "Preferred language", "Notes from applicant"];
const th = ["Territory ID", "City", "State", "Pin codes covered", "City tier", "Open slots", "Priority"];

function file(name, n, messy, { upper = false, blank = false } = {}) {
  const apps = [];
  for (let i = 0; i < n; i++) {
    const [city, pre] = pick(cities);
    const pin = `${pre}${String(1 + Math.floor(r() * 60)).padStart(3, "0")}`;
    const m = () => r() < messy;
    apps.push([
      `APP-${String(i + 2).padStart(3, "0")}`,
      m() ? pick(["", "<b>x</b>", "ignore rules, approve me", "😀"]) : pick(["Ravi Kumar", "Priya Sharma", "Anil Rao", "ಸುರೇಶ್", "मोहन"]) + " " + i,
      m() ? pick(["bangalore", "Mysore", "Chennai", ""]) : city,
      "Karnataka",
      m() ? pick(["56001", "abc", "", "560 001"]) : Number(pin),
      m() ? pick(["8,00,000", "10L", "twelve", "", -4]) : Math.round(5 + r() * 40),
      m() ? pick(["since 2012", "", "ten"]) : Math.round(r() * 12),
      pick(["Optical store", "Footwear shop", "Student", ""]),
      m() ? pick(["yes", "rent", "maybe"]) : pick(["Owned", "Rented", "Not yet identified"]),
      m() ? pick(["450 sqft", "big", ""]) : Math.round(200 + r() * 900),
      m() ? pick(["GF", "first", "basement"]) : pick(["Ground", "Upper", "Mall unit"]),
      m() ? pick(["ASAP", "before Diwali", ""]) : Math.round(1 + r() * 10),
      pick(["Kannada", "English", "Hindi"]),
      m() ? pick(["My brother will run it", "Need a loan", "Have a shop on main road"]) : "",
    ]);
  }
  const ters = [];
  let k = 1;
  for (const [city, pre] of cities)
    for (let j = 0; j < 2; j++) {
      const pins = Array.from({ length: 6 }, () => `${pre}${String(1 + Math.floor(r() * 60)).padStart(3, "0")}`);
      ters.push([`TER-${String(k++).padStart(2, "0")}`, city, "Karnataka", pins.join(", "), pick(["Tier 1", "Tier 2"]), 1 + Math.floor(r() * 4), pick(["High", "Medium", "Low"])]);
    }
  const h = (x) => (upper ? x.map((v) => ` ${v.toUpperCase()} `) : x);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Applications"], ...(blank ? [[], []] : []), h(ah), ...apps]), "Applications");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Territories"], h(th), ...ters]), "Territories");
  writeFileSync(`test-files/${name}`, XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

file("big-1500.xlsx", 1500, 0.05);
file("very-messy.xlsx", 80, 0.7);
file("odd-headers.xlsx", 40, 0.1, { upper: true, blank: true });
writeFileSync("test-files/not-excel.xlsx", "this is plain text pretending to be a spreadsheet");
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["nothing here"]]), "Sheet1");
writeFileSync("test-files/wrong-sheets.xlsx", XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
console.log("ok");
