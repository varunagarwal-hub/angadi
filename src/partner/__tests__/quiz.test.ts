import { describe, expect, it } from "vitest";
import { QUIZ, scoreQuiz, PASS_MARK } from "../../i18n/quiz";
import { MODULES } from "../../i18n/templates";

describe("training checks (SPEC §16.11)", () => {
  it("has 5 statements in all three languages for every module except shadowing", () => {
    for (const key of Object.keys(MODULES).filter((k) => k !== "shadowing")) {
      expect(QUIZ[key], key).toHaveLength(5);
      for (const q of QUIZ[key]) for (const l of ["en", "kn", "hi"] as const) expect(q.text[l].length, `${key} ${l}`).toBeGreaterThan(10);
    }
  });
  it("scores answers and uses a pass mark of 4", () => {
    const right = QUIZ.money.map((q) => q.answer);
    expect(scoreQuiz("money", right)).toBe(5);
    expect(scoreQuiz("money", right.map((a, i) => (i === 0 ? !a : a)))).toBe(4);
    expect(PASS_MARK).toBe(4);
  });
});
