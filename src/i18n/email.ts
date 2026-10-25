// Formal email version of a partner message: a subject line, "Dear …" instead of "Namaste …",
// and a proper signature. The facts are the same text the WhatsApp message uses.
import type { Lang } from "./templates";

type T3 = Record<Lang, string>;

const DEAR: Record<Lang, (n: string) => string> = {
  en: (n) => `Dear ${n},`,
  hi: (n) => `आदरणीय ${n} जी,`,
  kn: (n) => `ಮಾನ್ಯ ${n} ಅವರೇ,`,
};

const SIGNATURE: T3 = {
  en: "Warm regards,\nFranchise Expansion Team\nNamma Angadi",
  hi: "सादर,\nफ्रैंचाइज़ी विस्तार टीम\nनम्मा अंगडी (Namma Angadi)",
  kn: "ವಂದನೆಗಳೊಂದಿಗೆ,\nಫ್ರಾಂಚೈಸಿ ವಿಸ್ತರಣಾ ತಂಡ\nನಮ್ಮ ಅಂಗಡಿ (Namma Angadi)",
};

const SUBJECT: Record<string, T3> = {
  Approved: { en: "Your franchise application {id} is approved", hi: "आपका फ्रैंचाइज़ी आवेदन {id} स्वीकृत (Approved) हुआ", kn: "ನಿಮ್ಮ ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿ {id} ಅನುಮೋದನೆಗೊಂಡಿದೆ (Approved)" },
  Conditional: { en: "Your franchise application {id}: approved with conditions", hi: "आपका फ्रैंचाइज़ी आवेदन {id}: शर्तों के साथ स्वीकृत (Conditional)", kn: "ನಿಮ್ಮ ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿ {id}: ಷರತ್ತುಬದ್ಧ ಅನುಮೋದನೆ (Conditional)" },
  "On hold": { en: "Your franchise application {id}: a few details needed", hi: "आपका फ्रैंचाइज़ी आवेदन {id}: कुछ जानकारी चाहिए", kn: "ನಿಮ್ಮ ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿ {id}: ಕೆಲವು ಮಾಹಿತಿ ಬೇಕು" },
  Waitlisted: { en: "Your franchise application {id}: waitlist update", hi: "आपका फ्रैंचाइज़ी आवेदन {id}: प्रतीक्षा सूची की जानकारी", kn: "ನಿಮ್ಮ ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿ {id}: ಕಾಯುವ ಪಟ್ಟಿಯ ಮಾಹಿತಿ" },
  Declined: { en: "Your franchise application {id}: our decision", hi: "आपका फ्रैंचाइज़ी आवेदन {id}: हमारा निर्णय", kn: "ನಿಮ್ಮ ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿ {id}: ನಮ್ಮ ನಿರ್ಧಾರ" },
  link: { en: "Your Namma Angadi partner page", hi: "आपका नम्मा अंगडी पार्टनर पेज", kn: "ನಿಮ್ಮ ನಮ್ಮ ಅಂಗಡಿ ಪಾಲುದಾರ ಪುಟ" },
  post: { en: "Franchise opportunity: open a Namma Angadi store", hi: "फ्रैंचाइज़ी अवसर: नम्मा अंगडी स्टोर खोलें", kn: "ಫ್ರಾಂಚೈಸಿ ಅವಕಾಶ: ನಮ್ಮ ಅಂಗಡಿ ಅಂಗಡಿ ತೆರೆಯಿರಿ" },
};

/** Turn a chat-style partner message into a formal email. */
export function emailFrom(text: string, opts: { lang: Lang; name?: string | null; kind: string; id?: string }): { subject: string; body: string } {
  const { lang, name, kind, id = "" } = opts;
  const parts = text.split("\n\n");
  // Drop the chat greeting and the "— Expansion team" sign-off; the email has its own.
  if (name && parts.length && parts[0].includes(name) && parts[0].trim().endsWith(",")) parts.shift();
  if (parts.length && parts[parts.length - 1].startsWith("— ")) parts.pop();
  const body = [name ? DEAR[lang](name) : null, ...parts, SIGNATURE[lang]].filter(Boolean).join("\n\n");
  const subject = (SUBJECT[kind]?.[lang] ?? SUBJECT.Approved[lang]).replace("{id}", id);
  return { subject, body };
}

export function mailtoHref(e: { subject: string; body: string }, to = ""): string {
  // encodeURIComponent keeps line breaks as %0A, which mail apps turn into new lines.
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(e.body)}`;
}
