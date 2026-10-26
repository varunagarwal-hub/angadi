import { describe, expect, it } from "vitest";
import { emailFrom, mailtoHref } from "../../i18n/email";

describe("email version of a partner message", () => {
  const chat = "Namaste Ravi Kumar,\n\nGood news: your franchise application APP-001 is Approved.\n\nReply to this message if you have any questions.\n\n— Expansion team";

  it("swaps the chat greeting and sign-off for a formal letter", () => {
    const e = emailFrom(chat, { lang: "en", name: "Ravi Kumar", kind: "Approved", id: "APP-001" });
    expect(e.subject).toBe("Your franchise application APP-001 is approved");
    expect(e.body.startsWith("Dear Ravi Kumar,")).toBe(true);
    expect(e.body).toContain("APP-001 is Approved");
    expect(e.body).not.toContain("Namaste");
    expect(e.body).not.toContain("— Expansion team");
    expect(e.body.endsWith("Namma Angadi")).toBe(true);
  });

  it("writes the subject and greeting in the partner's language", () => {
    const e = emailFrom("ನಮಸ್ಕಾರ ರವಿ ಅವರೇ,\n\nಪಠ್ಯ\n\n— ವಿಸ್ತರಣಾ ತಂಡ", { lang: "kn", name: "ರವಿ", kind: "On hold", id: "APP-007" });
    expect(e.subject).toContain("APP-007");
    expect(e.body.startsWith("ಮಾನ್ಯ ರವಿ ಅವರೇ,")).toBe(true);
  });

  it("encodes a mailto link with line breaks", () => {
    const href = mailtoHref({ subject: "A & B", body: "one\ntwo" });
    expect(href).toBe("mailto:?subject=A%20%26%20B&body=one%0Atwo");
  });
});
