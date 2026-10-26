import { describe, expect, it } from "vitest";
import { parseMessage } from "../intent";
import { runEngine, toEngineInput } from "../run";
import { stress } from "./helpers";

const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
const p = (m: string) => parseMessage(m, r);
const kinds = (m: string) => p(m).intents.map((i) => i.kind);

describe("rules-based intent parser (judge simulation prompts)", () => {
  it("1. explains a held application", () => {
    expect(p("Why is APP-007 on hold?").intents[0]).toMatchObject({ kind: "explain", appId: "APP-007", askedStatus: "On hold" });
  });
  it("2. explains with a money premise", () => {
    expect(p("Why didn't APP-003 get approved? He has the most money.").intents[0]).toMatchObject({ kind: "explain", appId: "APP-003", mentionsMoney: true });
  });
  it("3. pin competition query", () => {
    expect(p("Who is competing for pin 560043?").intents[0]).toMatchObject({ kind: "query", query: "pin", pin: "560043" });
  });
  it("4. ground-floor space update", () => {
    expect(p("APP-012 has now found a ground-floor space").intents[0]).toMatchObject({ kind: "update_app", appId: "APP-012", changes: { floor: "Ground" } });
  });
  it("5. undo", () => expect(kinds("Undo")).toEqual(["undo"]));
  it("6. owned ground floor shop with size", () => {
    expect(p("APP-007 confirms he owns a 450 sq ft ground floor shop").intents[0]).toMatchObject({
      kind: "update_app",
      changes: { space: "Owned" }, // size and floor already match the form, so only the space changes
    });
  });
  it("7. withdrawal", () => expect(p("APP-017 has withdrawn").intents[0]).toMatchObject({ kind: "withdraw", appId: "APP-017" }));
  it("8. territory slots", () => {
    expect(p("TER-09 now has 1 open slot").intents[0]).toMatchObject({ kind: "update_terr", territoryId: "TER-09", changes: { openSlots: 1 } });
  });
  it("9. new existing store", () => expect(p("A new store has opened in 570020").intents[0]).toMatchObject({ kind: "add_store", pin: "570020" }));
  it("10. what-if preview", () => {
    const i = p("What if APP-021 had 30 lakh?").intents[0];
    expect(i.kind).toBe("what_if");
    if (i.kind === "what_if") expect(i.inner[0]).toMatchObject({ kind: "update_app", appId: "APP-021", changes: { investmentLakh: 30 } });
  });
  it("11. unknown ID with a suggestion", () => {
    expect(p("Why is APP-099 on hold?").intents[0]).toMatchObject({ kind: "not_found", id: "APP-099", suggestion: "APP-009" });
  });
  it("12. wrong premise is detected as a question about status", () => {
    expect(p("Why is APP-002 on hold?").intents[0]).toMatchObject({ kind: "explain", appId: "APP-002", askedStatus: "On hold" });
  });
  it("13. approve without a reason", () => expect(p("Approve APP-032").intents[0]).toMatchObject({ kind: "override", appId: "APP-032", status: "Approved", reason: null }));
  it("14. Hinglish investment update", () => {
    expect(p("APP-005 ka investment ab 60 lakh hai").intents[0]).toMatchObject({ kind: "update_app", changes: { investmentLakh: 60 } });
  });
  it("15. two updates in one message", () => {
    expect(kinds("APP-012 found a ground floor shop and APP-017 has withdrawn")).toEqual(["update_app", "withdraw"]);
  });
  it("16. compare", () => expect(p("Compare APP-024 and APP-025").intents[0]).toMatchObject({ kind: "compare", appIds: ["APP-024", "APP-025"] }));
  it("17. explain a territory", () => expect(p("Why did TER-01 go to these applicants?").intents[0]).toMatchObject({ kind: "explain_terr", territoryId: "TER-01" }));
  it("18. new applicant", () => {
    const i = p("New applicant APP-040, Ramya Shetty, Mysuru 570020, 30 lakh, 4 years retail, rented 400 sq ft ground floor, Kannada").intents[0];
    expect(i).toMatchObject({
      kind: "add_app",
      id: "APP-040",
      fields: { name: "Ramya Shetty", city: "Mysuru", pin: "570020", investmentLakh: 30, experienceYears: 4, space: "Rented", sizeSqft: 400, floor: "Ground", language: "Kannada" },
    });
  });
  it("19. override with reason", () => {
    expect(p("Approve APP-018 anyway, the area manager knows her personally").intents[0]).toMatchObject({
      kind: "override",
      appId: "APP-018",
      status: "Approved",
      reason: "the area manager knows her personally",
    });
  });
  it("20. override at a specific pin", () => expect(p("Approve APP-003 at 560038").intents[0]).toMatchObject({ kind: "override", appId: "APP-003", pin: "560038" }));
  it("21. recruitment gaps", () => expect(p("Which territories still need partners?").intents[0]).toMatchObject({ kind: "query", query: "gaps" }));
  it("22. today's actions", () => expect(p("What should the team do today?").intents[0]).toMatchObject({ kind: "query", query: "actions" }));

  it("other phrasings", () => {
    expect(p("Who is next in line for TER-05?").intents[0]).toMatchObject({ kind: "query", query: "next_in_line", territoryId: "TER-05" });
    expect(p("What does APP-012 need to do?").intents[0]).toMatchObject({ kind: "explain", focus: "next" });
    expect(p("APP-016 has arranged 3 lakh more").intents[0]).toMatchObject({ kind: "update_app", changes: { investmentLakh: 25 } });
    expect(p("Add one more slot to TER-05").intents[0]).toMatchObject({ kind: "update_terr", changes: { openSlots: 2 } });
    expect(p("APP-033 confirms she will stay in Mysuru").intents[0]).toMatchObject({ kind: "update_app", resolve: ["LOCATION_CONTRADICTION"] });
    expect(p("show all on hold applications").intents[0]).toMatchObject({ kind: "query", query: "list_status", status: "On hold" });
    expect(p("hello").confidence).toBe("low");
  });
});

describe("applicants named instead of numbered, in any wording or script", () => {
  const first = (m: string) => p(m).intents[0] as { kind: string; appId?: string; appIds?: string[] };
  it("answers 'what is the application number of …' in English, Hinglish, Hindi and Kannada", () => {
    for (const m of [
      "Can you find the application number of Suresh Gowda?",
      "kya aap Suresh Gowda ka application number bata sakte ho?",
      "सुरेश गौड़ा का एप्लीकेशन नंबर क्या है?",
      "ಸುರೇಶ್ ಗೌಡ ಅವರ ಅರ್ಜಿ ಸಂಖ್ಯೆ ಏನು?",
      "suresh gouda",
    ]) {
      const i = first(m);
      expect(i.kind, m).toBe("lookup");
      expect(i.appIds, m).toEqual(["APP-007"]);
    }
  });
  it("turns a name into the application in any question", () => {
    expect(first("Why is Suresh Gowda on hold?")).toMatchObject({ kind: "explain", appId: "APP-007" });
    expect(first("Suresh Gowda hold pe kyu hai?")).toMatchObject({ kind: "explain", appId: "APP-007" });
    expect(first("What does Arjun Rao need to do next?")).toMatchObject({ kind: "explain", appId: "APP-005" });
  });
  it("lists everyone who shares a name", () => {
    const i = first("Priya Sharma ka number?");
    expect(i.kind).toBe("lookup");
    expect(i.appIds).toEqual(["APP-002", "APP-028"]);
  });
  it("reads 'application 7' and Hindi digits as APP-007", () => {
    expect(first("Why is application 7 on hold?")).toMatchObject({ kind: "explain", appId: "APP-007" });
    expect(first("APP-००७ क्यों रुका है?")).toMatchObject({ kind: "explain", appId: "APP-007" });
  });
  it("does not see names in ordinary questions", () => {
    expect(kinds("Which territories still need partners?")).toEqual(["query"]);
    expect(kinds("What should the team do today?")).toEqual(["query"]);
  });
});
