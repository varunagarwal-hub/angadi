// Partner-facing text in English, Kannada and Hindi (SPEC §9.3, §9.5).
// Messages are assembled from structured facts (codes, pins, amounts, dates), never by translating English sentences.
import { CITIES, type EngineConfig } from "../engine/config";
import { addDays } from "../engine/dates";
import type { Application, City, Decision, EngineResult, Language, Status, Tier } from "../engine/types";

export type Lang = "en" | "kn" | "hi";
export const LANG_OF: Record<Language, Lang> = { English: "en", Kannada: "kn", Hindi: "hi" };
export const LANG_LABEL: Record<Lang, string> = { en: "English", kn: "ಕನ್ನಡ", hi: "हिंदी" };
export const LANG_FONT: Record<Lang, string> = { en: "font-sans", kn: "font-kn", hi: "font-hi" };

type T3 = Record<Lang, string>;

export const MODULES: Record<string, { title: T3; desc: T3 }> = {
  retail_fundamentals: {
    title: { en: "Retail fundamentals", kn: "ಚಿಲ್ಲರೆ ವ್ಯಾಪಾರದ ಮೂಲಪಾಠಗಳು", hi: "खुदरा व्यापार की बुनियादी बातें" },
    desc: {
      en: "How a shop runs day to day: footfall, stock, display and service.",
      kn: "ಅಂಗಡಿ ದಿನನಿತ್ಯ ಹೇಗೆ ನಡೆಯುತ್ತದೆ: ಗ್ರಾಹಕರ ಓಡಾಟ, ದಾಸ್ತಾನು, ಪ್ರದರ್ಶನ ಮತ್ತು ಸೇವೆ.",
      hi: "दुकान रोज़ कैसे चलती है: ग्राहकों का आना-जाना, स्टॉक, डिस्प्ले और सेवा।",
    },
  },
  shadowing: {
    title: { en: "3-day shadowing at {store}", kn: "{store} ಅಂಗಡಿಯಲ್ಲಿ 3 ದಿನಗಳ ಪ್ರಾಯೋಗಿಕ ತರಬೇತಿ", hi: "{store} पर 3 दिन साथ रहकर सीखना" },
    desc: {
      en: "Work alongside the team at one of our running stores before your own opens.",
      kn: "ನಿಮ್ಮ ಅಂಗಡಿ ತೆರೆಯುವ ಮೊದಲು ನಮ್ಮ ನಡೆಯುತ್ತಿರುವ ಅಂಗಡಿಯ ತಂಡದೊಂದಿಗೆ ಕೆಲಸ ಮಾಡಿ.",
      hi: "अपना स्टोर खुलने से पहले हमारे चल रहे स्टोर की टीम के साथ काम करें।",
    },
  },
  brand: {
    title: { en: "Brand and product basics", kn: "ಬ್ರ್ಯಾಂಡ್ ಮತ್ತು ಉತ್ಪನ್ನದ ಮೂಲಗಳು", hi: "ब्रांड और उत्पाद की बुनियादी जानकारी" },
    desc: {
      en: "Our range, pricing and what makes the brand different.",
      kn: "ನಮ್ಮ ಉತ್ಪನ್ನ ಶ್ರೇಣಿ, ಬೆಲೆ ಮತ್ತು ಬ್ರ್ಯಾಂಡ್‌ನ ವಿಶೇಷತೆ.",
      hi: "हमारी रेंज, कीमतें और ब्रांड को अलग क्या बनाता है।",
    },
  },
  operations: {
    title: { en: "Store operations and daily checklists", kn: "ಅಂಗಡಿ ಕಾರ್ಯಾಚರಣೆ ಮತ್ತು ದೈನಂದಿನ ಪರಿಶೀಲನಾ ಪಟ್ಟಿ", hi: "स्टोर संचालन और रोज़ की चेकलिस्ट" },
    desc: {
      en: "Opening and closing routines, hygiene and daily checks.",
      kn: "ಅಂಗಡಿ ತೆರೆಯುವ ಮತ್ತು ಮುಚ್ಚುವ ಕ್ರಮ, ಸ್ವಚ್ಛತೆ ಮತ್ತು ದೈನಂದಿನ ಪರಿಶೀಲನೆ.",
      hi: "स्टोर खोलने और बंद करने का तरीका, साफ़-सफ़ाई और रोज़ की जाँच।",
    },
  },
  billing: {
    title: { en: "Billing, POS and inventory", kn: "ಬಿಲ್ಲಿಂಗ್, POS ಮತ್ತು ದಾಸ್ತಾನು", hi: "बिलिंग, POS और इन्वेंटरी" },
    desc: {
      en: "Using the billing system, stock counts and reorders.",
      kn: "ಬಿಲ್ಲಿಂಗ್ ವ್ಯವಸ್ಥೆ ಬಳಕೆ, ದಾಸ್ತಾನು ಎಣಿಕೆ ಮತ್ತು ಮರು ಆರ್ಡರ್.",
      hi: "बिलिंग सिस्टम का इस्तेमाल, स्टॉक की गिनती और दोबारा ऑर्डर।",
    },
  },
  customer: {
    title: { en: "Customer experience and selling", kn: "ಗ್ರಾಹಕರ ಅನುಭವ ಮತ್ತು ಮಾರಾಟ", hi: "ग्राहक अनुभव और बिक्री" },
    desc: {
      en: "Greeting, helping customers choose, and handling returns.",
      kn: "ಗ್ರಾಹಕರನ್ನು ಸ್ವಾಗತಿಸುವುದು, ಆಯ್ಕೆಗೆ ಸಹಾಯ ಮಾಡುವುದು ಮತ್ತು ಹಿಂತಿರುಗಿಸುವಿಕೆ ನಿರ್ವಹಣೆ.",
      hi: "ग्राहकों का स्वागत, चुनने में मदद और वापसी को संभालना।",
    },
  },
  marketing: {
    title: { en: "Local marketing", kn: "ಸ್ಥಳೀಯ ಮಾರುಕಟ್ಟೆ ಪ್ರಚಾರ", hi: "स्थानीय मार्केटिंग" },
    desc: {
      en: "Launch offers, local events and building repeat customers.",
      kn: "ಆರಂಭಿಕ ಕೊಡುಗೆಗಳು, ಸ್ಥಳೀಯ ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಮರಳಿ ಬರುವ ಗ್ರಾಹಕರು.",
      hi: "शुरुआती ऑफ़र, स्थानीय कार्यक्रम और दोबारा आने वाले ग्राहक।",
    },
  },
  staff: {
    title: { en: "Staff management and compliance", kn: "ಸಿಬ್ಬಂದಿ ನಿರ್ವಹಣೆ ಮತ್ತು ನಿಯಮ ಪಾಲನೆ", hi: "स्टाफ़ प्रबंधन और नियम-पालन" },
    desc: {
      en: "Hiring, shifts, licences and GST basics.",
      kn: "ನೇಮಕಾತಿ, ಪಾಳಿಗಳು, ಪರವಾನಗಿಗಳು ಮತ್ತು GST ಮೂಲಗಳು.",
      hi: "भर्ती, शिफ़्ट, लाइसेंस और GST की बुनियादी बातें।",
    },
  },
  money: {
    title: { en: "Money: daily cash, margins and payback", kn: "ಹಣಕಾಸು: ದೈನಂದಿನ ನಗದು, ಲಾಭಾಂಶ ಮತ್ತು ಹೂಡಿಕೆ ಮರುಪಡೆಯುವಿಕೆ", hi: "पैसा: रोज़ की नकदी, मार्जिन और निवेश की वापसी" },
    desc: {
      en: "Cash handling, reading your margins and tracking payback.",
      kn: "ನಗದು ನಿರ್ವಹಣೆ, ಲಾಭಾಂಶ ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವುದು ಮತ್ತು ಹೂಡಿಕೆ ಮರುಪಡೆಯುವಿಕೆಯ ಲೆಕ್ಕ.",
      hi: "नकदी संभालना, मार्जिन समझना और निवेश की वापसी पर नज़र रखना।",
    },
  },
  mall: {
    title: { en: "Working with mall management", kn: "ಮಾಲ್ ಆಡಳಿತದೊಂದಿಗೆ ಕೆಲಸ ಮಾಡುವುದು", hi: "मॉल प्रबंधन के साथ काम करना" },
    desc: {
      en: "Mall rules, timings, maintenance charges and joint promotions.",
      kn: "ಮಾಲ್ ನಿಯಮಗಳು, ಸಮಯ, ನಿರ್ವಹಣಾ ಶುಲ್ಕ ಮತ್ತು ಜಂಟಿ ಪ್ರಚಾರಗಳು.",
      hi: "मॉल के नियम, समय, रखरखाव शुल्क और मिलकर प्रचार।",
    },
  },
  drill: {
    title: { en: "Opening-day drill", kn: "ಉದ್ಘಾಟನಾ ದಿನದ ಅಭ್ಯಾಸ", hi: "उद्घाटन दिवस का अभ्यास" },
    desc: {
      en: "A full rehearsal of opening day with your whole team.",
      kn: "ನಿಮ್ಮ ಇಡೀ ತಂಡದೊಂದಿಗೆ ಉದ್ಘಾಟನಾ ದಿನದ ಸಂಪೂರ್ಣ ಪೂರ್ವಾಭ್ಯಾಸ.",
      hi: "पूरी टीम के साथ उद्घाटन के दिन का पूरा अभ्यास।",
    },
  },
};

export const WHO: Record<string, T3> = {
  owner: { en: "Owner", kn: "ಮಾಲೀಕರು", hi: "मालिक" },
  operator: { en: "Nominated operator", kn: "ನಾಮನಿರ್ದೇಶಿತ ನಿರ್ವಾಹಕರು", hi: "नामित संचालक" },
  owner_operator: { en: "Owner and operator", kn: "ಮಾಲೀಕರು ಮತ್ತು ನಿರ್ವಾಹಕರು", hi: "मालिक और संचालक" },
  all: { en: "Owner and all staff", kn: "ಮಾಲೀಕರು ಮತ್ತು ಎಲ್ಲಾ ಸಿಬ್ಬಂದಿ", hi: "मालिक और पूरा स्टाफ़" },
};

export const MODULE_NOTES: Record<string, T3> = {
  short: { en: "Shortened: you already know eyewear", kn: "ಸಂಕ್ಷಿಪ್ತ: ನಿಮಗೆ ಕನ್ನಡಕ ವ್ಯಾಪಾರ ಈಗಾಗಲೇ ಗೊತ್ತಿದೆ", hi: "छोटा किया गया: आप चश्मों का काम पहले से जानते हैं" },
  added: { en: "Added for you", kn: "ನಿಮಗಾಗಿ ಸೇರಿಸಲಾಗಿದೆ", hi: "आपके लिए जोड़ा गया" },
};

export const TRAINING_LANGUAGE_NOTE: Record<Lang, string> = {
  en: "Trainer and materials in English",
  kn: "ತರಬೇತುದಾರರು ಮತ್ತು ಸಾಮಗ್ರಿಗಳು ಕನ್ನಡದಲ್ಲಿ",
  hi: "प्रशिक्षक और सामग्री हिंदी में",
};

const CITY_NAME: Record<City, T3> = {
  Bengaluru: { en: "Bengaluru", kn: "ಬೆಂಗಳೂರು", hi: "बेंगलुरु" },
  Mysuru: { en: "Mysuru", kn: "ಮೈಸೂರು", hi: "मैसूरु" },
  Mangaluru: { en: "Mangaluru", kn: "ಮಂಗಳೂರು", hi: "मंगलुरु" },
  "Hubballi-Dharwad": { en: "Hubballi-Dharwad", kn: "ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ", hi: "हुब्बल्ली-धारवाड़" },
  Belagavi: { en: "Belagavi", kn: "ಬೆಳಗಾವಿ", hi: "बेलगावी" },
  Tumakuru: { en: "Tumakuru", kn: "ತುಮಕೂರು", hi: "तुमकुरु" },
  Davanagere: { en: "Davanagere", kn: "ದಾವಣಗೆರೆ", hi: "दावणगेरे" },
};

export function cityName(c: City | null | undefined, l: Lang): string {
  return c ? CITY_NAME[c][l] : "";
}

/** Long dates in the partner's language: "8 November 2026" / "8 ನವೆಂಬರ್ 2026" / "8 नवंबर 2026". */
export function dateIn(iso: string, l: Lang): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  try {
    return new Intl.DateTimeFormat(l === "en" ? "en-IN" : l === "kn" ? "kn-IN" : "hi-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

export function moduleTitle(key: string, l: Lang, store?: string): string {
  const m = MODULES[key];
  if (!m) return key;
  return m.title[l].replace("{store}", store ?? "");
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

const GREETING: Record<Lang, (name: string) => string> = {
  en: (n) => `Namaste ${n},`,
  kn: (n) => `ನಮಸ್ಕಾರ ${n} ಅವರೇ,`,
  hi: (n) => `नमस्ते ${n} जी,`,
};

const SIGN_OFF: T3 = { en: "Expansion team", kn: "ವಿಸ್ತರಣಾ ತಂಡ", hi: "विस्तार टीम" };
const REPLY: T3 = {
  en: "Reply to this message if you have any questions.",
  kn: "ಯಾವುದೇ ಪ್ರಶ್ನೆಗಳಿದ್ದರೆ ಈ ಸಂದೇಶಕ್ಕೆ ಉತ್ತರಿಸಿ.",
  hi: "कोई सवाल हो तो इस संदेश का जवाब दें।",
};

/** Condition phrases with {d} = due date. */
const COND: Record<string, T3> = {
  FUNDING_GAP_SMALL: { en: "arrange ₹{amt} lakh more by {d}", kn: "{d} ರೊಳಗೆ ಇನ್ನೂ ₹{amt} ಲಕ್ಷ ಹೊಂದಿಸಿ", hi: "{d} तक ₹{amt} लाख और जुटाएँ" },
  SPACE_NEEDED: {
    en: "secure a ground-floor or mall space of at least {min} sq ft in pin {pin} by {d}",
    kn: "{d} ರೊಳಗೆ ಪಿನ್ {pin} ನಲ್ಲಿ ಕನಿಷ್ಠ {min} ಚದರ ಅಡಿಯ ನೆಲ ಮಹಡಿ ಅಥವಾ ಮಾಲ್ ಸ್ಥಳವನ್ನು ಪಡೆದುಕೊಳ್ಳಿ",
    hi: "{d} तक पिन {pin} में कम से कम {min} वर्ग फ़ुट की ग्राउंड फ़्लोर या मॉल वाली जगह लें",
  },
  RELOCATE_STORE: {
    en: "your pin {old} already has our store {store}, so find a space in pin {pin} by {d}",
    kn: "ನಿಮ್ಮ ಪಿನ್ {old} ನಲ್ಲಿ ಈಗಾಗಲೇ ನಮ್ಮ ಅಂಗಡಿ {store} ಇದೆ, ಆದ್ದರಿಂದ {d} ರೊಳಗೆ ಪಿನ್ {pin} ನಲ್ಲಿ ಸ್ಥಳವನ್ನು ಹುಡುಕಿ",
    hi: "आपके पिन {old} में हमारा स्टोर {store} पहले से है, इसलिए {d} तक पिन {pin} में जगह ढूँढें",
  },
  RELOCATE_TAKEN: {
    en: "pin {old} has gone to another applicant, so find a space in pin {pin} by {d}",
    kn: "ಪಿನ್ {old} ಬೇರೆ ಅರ್ಜಿದಾರರಿಗೆ ಹೋಗಿದೆ, ಆದ್ದರಿಂದ {d} ರೊಳಗೆ ಪಿನ್ {pin} ನಲ್ಲಿ ಸ್ಥಳವನ್ನು ಹುಡುಕಿ",
    hi: "पिन {old} किसी दूसरे आवेदक को मिला है, इसलिए {d} तक पिन {pin} में जगह ढूँढें",
  },
  FLOOR_UPPER: { en: "move to a ground-floor or mall unit by {d}", kn: "{d} ರೊಳಗೆ ನೆಲ ಮಹಡಿ ಅಥವಾ ಮಾಲ್ ಘಟಕಕ್ಕೆ ಸ್ಥಳಾಂತರಿಸಿ", hi: "{d} तक ग्राउंड फ़्लोर या मॉल यूनिट में जाएँ" },
  FLOOR_UNKNOWN: { en: "tell us which floor your space is on by {d}", kn: "{d} ರೊಳಗೆ ನಿಮ್ಮ ಸ್ಥಳ ಯಾವ ಮಹಡಿಯಲ್ಲಿದೆ ಎಂದು ತಿಳಿಸಿ", hi: "{d} तक बताएँ कि आपकी जगह किस मंज़िल पर है" },
  SIZE_UNKNOWN: { en: "share the carpet area of your space by {d}", kn: "{d} ರೊಳಗೆ ನಿಮ್ಮ ಸ್ಥಳದ ಕಾರ್ಪೆಟ್ ವಿಸ್ತೀರ್ಣವನ್ನು ತಿಳಿಸಿ", hi: "{d} तक अपनी जगह का कार्पेट एरिया बताएँ" },
  SIZE_SMALL: { en: "find a space of at least {min} sq ft by {d}", kn: "{d} ರೊಳಗೆ ಕನಿಷ್ಠ {min} ಚದರ ಅಡಿಯ ಸ್ಥಳವನ್ನು ಹುಡುಕಿ", hi: "{d} तक कम से कम {min} वर्ग फ़ुट की जगह ढूँढें" },
  NO_RETAIL_EXPERIENCE: {
    en: "complete our extended 3-week training and hire an experienced store manager",
    kn: "ನಮ್ಮ 3 ವಾರಗಳ ವಿಸ್ತೃತ ತರಬೇತಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ ಮತ್ತು ಅನುಭವಿ ಅಂಗಡಿ ವ್ಯವಸ್ಥಾಪಕರನ್ನು ನೇಮಿಸಿ",
    hi: "हमारा 3 हफ़्ते का विस्तृत प्रशिक्षण पूरा करें और एक अनुभवी स्टोर मैनेजर रखें",
  },
  ABSENTEE_OWNER: {
    en: "by {d}, name the full-time person who will run the store; they must attend training",
    kn: "{d} ರೊಳಗೆ ಅಂಗಡಿಯನ್ನು ಪೂರ್ಣಾವಧಿ ನಡೆಸುವವರ ಹೆಸರು ತಿಳಿಸಿ; ಅವರು ತರಬೇತಿಗೆ ಹಾಜರಾಗಬೇಕು",
    hi: "{d} तक उस व्यक्ति का नाम बताएँ जो पूरे समय स्टोर चलाएगा; उन्हें प्रशिक्षण में आना होगा",
  },
  TIMELINE_UNREALISTIC: {
    en: "agree a revised opening date of {open}",
    kn: "{open} ರ ಪರಿಷ್ಕೃತ ಆರಂಭ ದಿನಾಂಕಕ್ಕೆ ಒಪ್ಪಿಗೆ ನೀಡಿ",
    hi: "{open} की संशोधित उद्घाटन तारीख़ पर सहमति दें",
  },
};

/** What we need from a held applicant, by blocking code. */
export const HOLD_ITEM: Record<string, T3> = {
  SPACE_CONTRADICTION: {
    en: "whether you already have a shop space, and whether it is owned or rented",
    kn: "ನಿಮ್ಮ ಬಳಿ ಈಗಾಗಲೇ ಅಂಗಡಿ ಸ್ಥಳ ಇದೆಯೇ, ಅದು ಸ್ವಂತದ್ದೇ ಅಥವಾ ಬಾಡಿಗೆಯದ್ದೇ",
    hi: "क्या आपके पास पहले से दुकान की जगह है, और वह अपनी है या किराये की",
  },
  PIN_MISSING: { en: "the 6-digit pin code where you want to open", kn: "ಅಂಗಡಿ ತೆರೆಯಲು ಬಯಸುವ ಸ್ಥಳದ 6 ಅಂಕಿಯ ಪಿನ್ ಕೋಡ್", hi: "जहाँ स्टोर खोलना है वहाँ का 6 अंकों का पिन कोड" },
  PIN_CITY_MISMATCH: {
    en: "your correct city and pin (pin {pin} is in {pinCity}, but the form says {city})",
    kn: "ನಿಮ್ಮ ಸರಿಯಾದ ನಗರ ಮತ್ತು ಪಿನ್ (ಪಿನ್ {pin} {pinCity} ನಲ್ಲಿದೆ, ಆದರೆ ಅರ್ಜಿಯಲ್ಲಿ {city} ಎಂದಿದೆ)",
    hi: "आपका सही शहर और पिन (पिन {pin} {pinCity} का है, पर फ़ॉर्म में {city} लिखा है)",
  },
  LOCATION_CONTRADICTION: {
    en: "which city you want to open in: {city} or {other}",
    kn: "ನೀವು ಯಾವ ನಗರದಲ್ಲಿ ಅಂಗಡಿ ತೆರೆಯಲು ಬಯಸುತ್ತೀರಿ: {city} ಅಥವಾ {other}",
    hi: "आप किस शहर में स्टोर खोलना चाहते हैं: {city} या {other}",
  },
  CITY: { en: "the city you want to open in", kn: "ಅಂಗಡಿ ತೆರೆಯಲು ಬಯಸುವ ನಗರ", hi: "जिस शहर में स्टोर खोलना है" },
  INVESTMENT_INVALID: { en: "how much you can invest, in ₹ lakh", kn: "ನೀವು ಎಷ್ಟು ಹೂಡಿಕೆ ಮಾಡಬಹುದು (₹ ಲಕ್ಷಗಳಲ್ಲಿ)", hi: "आप कितना निवेश कर सकते हैं (₹ लाख में)" },
  FUNDING_GAP_MEDIUM: {
    en: "a loan sanction letter or co-investor details for ₹{amt} lakh",
    kn: "₹{amt} ಲಕ್ಷಕ್ಕೆ ಸಾಲ ಮಂಜೂರಾತಿ ಪತ್ರ ಅಥವಾ ಸಹ-ಹೂಡಿಕೆದಾರರ ವಿವರ",
    hi: "₹{amt} लाख के लिए लोन स्वीकृति पत्र या सह-निवेशक की जानकारी",
  },
  DUPLICATE_APPLICATION: {
    en: "whether this is a repeat of application {other}",
    kn: "ಇದು ಅರ್ಜಿ {other} ರ ಪುನರಾವರ್ತನೆಯೇ ಎಂಬುದು",
    hi: "क्या यह आवेदन {other} का दोहराव है",
  },
  DUPLICATE_ID: { en: "your application details, as this ID was used twice", kn: "ನಿಮ್ಮ ಅರ್ಜಿಯ ವಿವರಗಳು (ಈ ಸಂಖ್ಯೆ ಎರಡು ಬಾರಿ ಬಳಕೆಯಾಗಿದೆ)", hi: "आपके आवेदन का विवरण (यह आईडी दो बार इस्तेमाल हुई है)" },
  NAME: { en: "your full name", kn: "ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು", hi: "आपका पूरा नाम" },
  SPACE: {
    en: "whether you own, rent, or are still looking for a shop space",
    kn: "ಅಂಗಡಿ ಸ್ಥಳ ಸ್ವಂತದ್ದೇ, ಬಾಡಿಗೆಯದ್ದೇ ಅಥವಾ ಇನ್ನೂ ಹುಡುಕುತ್ತಿದ್ದೀರಾ",
    hi: "दुकान की जगह आपकी अपनी है, किराये की है, या अभी ढूँढ रहे हैं",
  },
  OTHER: { en: "a few details in your application", kn: "ನಿಮ್ಮ ಅರ್ಜಿಯ ಕೆಲವು ವಿವರಗಳು", hi: "आपके आवेदन की कुछ जानकारी" },
};

const AND: T3 = { en: " and ", kn: " ಮತ್ತು ", hi: " और " };
/** WhatsApp-friendly bullet list; English items start with a capital letter. */
function bullets(items: string[], l: Lang): string {
  return items.map((i) => `• ${l === "en" ? i[0].toUpperCase() + i.slice(1) : i}`).join("\n");
}

const TRAINING_IN: Record<Language, T3> = {
  English: { en: "Your training will be in English.", kn: "ನಿಮ್ಮ ತರಬೇತಿ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಇರುತ್ತದೆ.", hi: "आपका प्रशिक्षण अंग्रेज़ी में होगा।" },
  Kannada: { en: "Your training will be in Kannada.", kn: "ನಿಮ್ಮ ತರಬೇತಿ ಕನ್ನಡದಲ್ಲಿ ಇರುತ್ತದೆ.", hi: "आपका प्रशिक्षण कन्नड़ में होगा।" },
  Hindi: { en: "Your training will be in Hindi.", kn: "ನಿಮ್ಮ ತರಬೇತಿ ಹಿಂದಿಯಲ್ಲಿ ಇರುತ್ತದೆ.", hi: "आपका प्रशिक्षण हिंदी में होगा।" },
};

export interface MessageContext {
  result: EngineResult;
  config: EngineConfig;
}

function holdItems(d: Decision, a: Application, l: Lang): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const i of d.issues) {
    if (i.severity !== "block" || i.source !== "rules") continue;
    let key = i.code;
    const v: Record<string, string | number> = {};
    if (i.code === "PIN_INVALID") key = "PIN_MISSING";
    if (i.code === "PIN_CITY_MISMATCH") {
      const pc = Object.entries(CITIES).find(([, c]) => a.pin?.startsWith(c.prefix))?.[0] as City | undefined;
      Object.assign(v, { pin: a.pin ?? "", pinCity: cityName(pc ?? null, l) || "?", city: cityName(a.city, l) });
    }
    if (i.code === "LOCATION_CONTRADICTION") {
      const other = (Object.keys(CITIES) as City[]).find((c) => c !== a.city && i.message.includes(c));
      Object.assign(v, { city: cityName(a.city, l), other: cityName(other ?? null, l) });
    }
    if (i.code === "FUNDING_GAP_MEDIUM") v.amt = i.fix?.match(/₹([\d.]+) lakh/)?.[1] ?? "";
    if (i.code === "DUPLICATE_APPLICATION") v.other = i.message.match(/APP-[\w#-]+/)?.[0] ?? "";
    if (i.code === "CITY_NOT_ALLOWED") key = "CITY";
    if (i.code === "REQUIRED_MISSING") key = i.field === "name" ? "NAME" : i.field === "space" ? "SPACE" : i.field === "city" ? "CITY" : "OTHER";
    const t = HOLD_ITEM[key] ?? HOLD_ITEM.OTHER;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(fill(t[l], v));
  }
  return out.length ? out : [HOLD_ITEM.OTHER[l]];
}

function conditionItems(d: Decision, a: Application, ctx: MessageContext, l: Lang): string[] {
  const today = ctx.result.today;
  return d.conditions.map((c) => {
    const due = dateIn(addDays(today, c.deadlineDays), l);
    const v: Record<string, string | number> = { d: due, pin: d.assignedPin ?? "", min: ctx.config.minSizeSqft, open: d.plan ? dateIn(d.plan.openingDate, l) : "" };
    if (c.code === "FUNDING_GAP_SMALL") {
      const t = a.city ? CITIES[a.city].tier : null;
      v.amt = t && a.investmentLakh ? Math.round((ctx.config.tierMinimum[t] - a.investmentLakh) * 10) / 10 : "";
    }
    let key = c.code;
    if (c.code === "RELOCATE_REQUIRED") {
      const store = ctx.result.stores.find((s) => s.pin === a.pin);
      key = store ? "RELOCATE_STORE" : "RELOCATE_TAKEN";
      Object.assign(v, { old: a.pin ?? "", store: store?.id ?? "" });
    }
    const t = COND[key];
    return t ? fill(t[l], v) : c.text;
  });
}

const STATUS_WORD: Record<Status, T3> = {
  Approved: { en: "Approved", kn: "ಅನುಮೋದನೆಗೊಂಡಿದೆ (Approved)", hi: "स्वीकृत (Approved)" },
  Conditional: { en: "Conditional", kn: "ಷರತ್ತುಬದ್ಧ ಅನುಮೋದನೆ (Conditional)", hi: "शर्तों के साथ स्वीकृत (Conditional)" },
  "On hold": { en: "On hold", kn: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ (On hold)", hi: "रुका हुआ (On hold)" },
  Waitlisted: { en: "Waitlisted", kn: "ಕಾಯುವ ಪಟ್ಟಿಯಲ್ಲಿದೆ (Waitlisted)", hi: "प्रतीक्षा सूची में (Waitlisted)" },
  Declined: { en: "Declined", kn: "ತಿರಸ್ಕರಿಸಲಾಗಿದೆ (Declined)", hi: "अस्वीकृत (Declined)" },
};

export function statusWord(s: Status, l: Lang): string {
  return STATUS_WORD[s][l];
}

/** Deterministic WhatsApp-style message for the partner (SPEC §9.5). */
export function partnerMessage(d: Decision, ctx: MessageContext, l: Lang): string {
  const a = ctx.result.applications[d.appId];
  const name = a.name ?? d.appId;
  const ter = d.territoryId ?? "";
  const lines: string[] = [GREETING[l](name)];

  if (d.status === "Approved") {
    const kyc = d.nextSteps.find((s) => s.text.startsWith("Send KYC"));
    const site = d.plan?.stages.find((s) => s.key === "site");
    const siteDue = d.plan && site ? dateIn(addDays(d.plan.kickoff, (site.startWeek + site.weeks) * 7), l) : "";
    const search = site?.label.startsWith("Site search");
    const v = { id: d.appId, pin: d.assignedPin ?? "", ter, d1: kyc ? dateIn(kyc.due, l) : "", d2: siteDue, open: d.plan ? dateIn(d.plan.openingDate, l) : "" };
    lines.push(
      fill(
        {
          en: "Good news: your franchise application {id} is Approved. We have reserved pin {pin} in {ter} for your store.",
          kn: "ಶುಭ ಸುದ್ದಿ: ನಿಮ್ಮ ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿ {id} ಅನುಮೋದನೆಗೊಂಡಿದೆ (Approved). ನಿಮ್ಮ ಅಂಗಡಿಗಾಗಿ {ter} ಪ್ರದೇಶದಲ್ಲಿ ಪಿನ್ {pin} ಅನ್ನು ಕಾಯ್ದಿರಿಸಿದ್ದೇವೆ.",
          hi: "अच्छी ख़बर: आपका फ्रैंचाइज़ी आवेदन {id} स्वीकृत (Approved) हो गया है। आपके स्टोर के लिए हमने {ter} में पिन {pin} आरक्षित किया है।",
        }[l],
        v,
      ),
    );
    lines.push(
      fill(
        {
          en: "Next steps: please send your KYC documents (PAN, GST, bank proof) by {d1}.",
          kn: "ಮುಂದಿನ ಹಂತಗಳು: ದಯವಿಟ್ಟು {d1} ರೊಳಗೆ ನಿಮ್ಮ KYC ದಾಖಲೆಗಳನ್ನು (PAN, GST, ಬ್ಯಾಂಕ್ ದಾಖಲೆ) ಕಳುಹಿಸಿ.",
          hi: "अगले कदम: कृपया {d1} तक अपने KYC दस्तावेज़ (PAN, GST, बैंक प्रमाण) भेजें।",
        }[l],
        v,
      ) +
        " " +
        fill(
          search
            ? { en: "Our team will share the site checklist and help you find a space in pin {pin} by {d2}.", kn: "ನಮ್ಮ ತಂಡವು {d2} ರೊಳಗೆ ಪಿನ್ {pin} ನಲ್ಲಿ ಸೂಕ್ತ ಸ್ಥಳ ಹುಡುಕಲು ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯನ್ನು ಹಂಚಿಕೊಳ್ಳುತ್ತದೆ.", hi: "हमारी टीम {d2} तक पिन {pin} में सही जगह ढूँढने के लिए चेकलिस्ट साझा करेगी।" }[l]
            : { en: "Our team will visit your space by {d2}.", kn: "ನಮ್ಮ ತಂಡವು {d2} ರೊಳಗೆ ನಿಮ್ಮ ಸ್ಥಳಕ್ಕೆ ಭೇಟಿ ನೀಡುತ್ತದೆ.", hi: "हमारी टीम {d2} तक आपकी जगह देखने आएगी।" }[l],
          v,
        ),
    );
    lines.push(
      fill({ en: "We expect to open around {open}.", kn: "ಸುಮಾರು {open} ರಂದು ಅಂಗಡಿ ಆರಂಭಿಸುವ ನಿರೀಕ್ಷೆ ಇದೆ.", hi: "स्टोर लगभग {open} तक खुलने की उम्मीद है।" }[l], v) + " " + TRAINING_IN[a.language][l],
    );
  } else if (d.status === "Conditional") {
    const v = { id: d.appId, pin: d.assignedPin ?? "", ter, held: d.slotHeldUntil ? dateIn(d.slotHeldUntil, l) : "", conds: bullets(conditionItems(d, a, ctx, l), l) };
    lines.push(
      fill(
        {
          en: "Your franchise application {id} is approved with conditions (Conditional). We are holding pin {pin} in {ter} for you until {held}.",
          kn: "ನಿಮ್ಮ ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿ {id} ಷರತ್ತುಗಳೊಂದಿಗೆ ಅನುಮೋದನೆಗೊಂಡಿದೆ (Conditional). {ter} ಪ್ರದೇಶದ ಪಿನ್ {pin} ಅನ್ನು {held} ರವರೆಗೆ ನಿಮಗಾಗಿ ಕಾಯ್ದಿರಿಸಿದ್ದೇವೆ.",
          hi: "आपका फ्रैंचाइज़ी आवेदन {id} शर्तों के साथ स्वीकृत (Conditional) हुआ है। {ter} में पिन {pin} हमने {held} तक आपके लिए रोककर रखा है।",
        }[l],
        v,
      ),
    );
    lines.push(
      fill(
        {
          en: "To confirm it, please:\n{conds}\nOnce these are done, your approval is final.",
          kn: "ಇದನ್ನು ಖಚಿತಪಡಿಸಲು ದಯವಿಟ್ಟು:\n{conds}\nಇವು ಪೂರ್ಣಗೊಂಡ ನಂತರ ನಿಮ್ಮ ಅನುಮೋದನೆ ಅಂತಿಮವಾಗುತ್ತದೆ.",
          hi: "इसे पक्का करने के लिए कृपया:\n{conds}\nये पूरे होते ही आपकी स्वीकृति अंतिम हो जाएगी।",
        }[l],
        v,
      ),
    );
  } else if (d.status === "On hold") {
    const v = { id: d.appId, items: bullets(holdItems(d, a, l), l) };
    lines.push(
      fill(
        {
          en: "Thank you for applying ({id}). Your application is On hold because we need a few details before we can decide. Please tell us:\n{items}",
          kn: "ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು ({id}). ನಿರ್ಧಾರ ತೆಗೆದುಕೊಳ್ಳುವ ಮೊದಲು ನಮಗೆ ಕೆಲವು ವಿವರಗಳು ಬೇಕಿರುವುದರಿಂದ ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ (On hold). ದಯವಿಟ್ಟು ತಿಳಿಸಿ:\n{items}",
          hi: "आवेदन करने के लिए धन्यवाद ({id})। फ़ैसला लेने से पहले हमें कुछ जानकारी चाहिए, इसलिए आपका आवेदन अभी रुका हुआ (On hold) है। कृपया बताएँ:\n{items}",
        }[l],
        v,
      ),
    );
    lines.push(
      { en: "Please reply with these and we will review your application straight away.", kn: "ಈ ವಿವರಗಳೊಂದಿಗೆ ಉತ್ತರಿಸಿ, ನಾವು ತಕ್ಷಣ ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಪರಿಶೀಲಿಸುತ್ತೇವೆ.", hi: "यह जानकारी भेजें, हम तुरंत आपके आवेदन की समीक्षा करेंगे।" }[l],
    );
  } else if (d.status === "Waitlisted") {
    const pos = d.territoryId ? (ctx.result.territories.find((t) => t.id === d.territoryId)?.waitlist.indexOf(d.appId) ?? -1) + 1 : 0;
    const store = ctx.result.stores.find((s) => s.pin === a.pin);
    const v = { id: d.appId, ter, pos: pos || "", pin: a.pin ?? "", store: store?.id ?? "" };
    lines.push(
      fill(
        {
          en: "Thank you for applying ({id}). Your application is Waitlisted:",
          kn: "ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು ({id}). ನಿಮ್ಮ ಅರ್ಜಿ ಕಾಯುವ ಪಟ್ಟಿಯಲ್ಲಿದೆ (Waitlisted):",
          hi: "आवेदन करने के लिए धन्यवाद ({id})। आपका आवेदन प्रतीक्षा सूची (Waitlisted) में है:",
        }[l],
        v,
      ),
    );
    const reason: Record<string, T3> = {
      OUTRANKED: {
        en: "{ter} has no free slot right now, and you are #{pos} in line. If a slot opens, we will contact you straight away.",
        kn: "{ter} ಪ್ರದೇಶದಲ್ಲಿ ಸದ್ಯ ಖಾಲಿ ಸ್ಥಾನವಿಲ್ಲ, ಮತ್ತು ಸರದಿಯಲ್ಲಿ ನೀವು #{pos} ಸ್ಥಾನದಲ್ಲಿದ್ದೀರಿ. ಸ್ಥಾನ ಖಾಲಿಯಾದ ತಕ್ಷಣ ನಾವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತೇವೆ.",
        hi: "{ter} में अभी कोई खाली स्लॉट नहीं है, और कतार में आपका नंबर #{pos} है। स्लॉट खुलते ही हम आपसे संपर्क करेंगे।",
      },
      NO_SLOTS: {
        en: "we are not opening new stores in {ter} right now. If that changes, you are #{pos} in line.",
        kn: "ನಾವು ಸದ್ಯ {ter} ಪ್ರದೇಶದಲ್ಲಿ ಹೊಸ ಅಂಗಡಿಗಳನ್ನು ತೆರೆಯುತ್ತಿಲ್ಲ. ಇದು ಬದಲಾದರೆ, ಸರದಿಯಲ್ಲಿ ನೀವು #{pos} ಸ್ಥಾನದಲ್ಲಿದ್ದೀರಿ.",
        hi: "हम अभी {ter} में नए स्टोर नहीं खोल रहे हैं। अगर यह बदलता है, तो कतार में आपका नंबर #{pos} है।",
      },
      PIN_TAKEN: {
        en: "pin {pin} has been given to another applicant, and we never open two stores in one pin. If you can find a space in another pin of {ter}, we can consider you again.",
        kn: "ಪಿನ್ {pin} ಅನ್ನು ಬೇರೆ ಅರ್ಜಿದಾರರಿಗೆ ನೀಡಲಾಗಿದೆ, ಮತ್ತು ನಾವು ಒಂದೇ ಪಿನ್‌ನಲ್ಲಿ ಎರಡು ಅಂಗಡಿಗಳನ್ನು ತೆರೆಯುವುದಿಲ್ಲ. {ter} ನ ಬೇರೆ ಪಿನ್‌ನಲ್ಲಿ ಸ್ಥಳ ಸಿಕ್ಕರೆ, ನಿಮ್ಮನ್ನು ಮತ್ತೆ ಪರಿಗಣಿಸಬಹುದು.",
        hi: "पिन {pin} किसी दूसरे आवेदक को दिया गया है, और हम एक पिन में दो स्टोर नहीं खोलते। अगर आपको {ter} के किसी दूसरे पिन में जगह मिल जाए, तो हम आप पर फिर से विचार कर सकते हैं।",
      },
      SITE_BLOCKED: {
        en: "pin {pin} already has our store {store}, and we never open two stores in one pin. If you can find a space in another pin of {ter}, we can consider you again.",
        kn: "ಪಿನ್ {pin} ನಲ್ಲಿ ಈಗಾಗಲೇ ನಮ್ಮ ಅಂಗಡಿ {store} ಇದೆ, ಮತ್ತು ನಾವು ಒಂದೇ ಪಿನ್‌ನಲ್ಲಿ ಎರಡು ಅಂಗಡಿಗಳನ್ನು ತೆರೆಯುವುದಿಲ್ಲ. {ter} ನ ಬೇರೆ ಪಿನ್‌ನಲ್ಲಿ ಸ್ಥಳ ಸಿಕ್ಕರೆ, ನಿಮ್ಮನ್ನು ಮತ್ತೆ ಪರಿಗಣಿಸಬಹುದು.",
        hi: "पिन {pin} में हमारा स्टोर {store} पहले से है, और हम एक पिन में दो स्टोर नहीं खोलते। अगर आपको {ter} के किसी दूसरे पिन में जगह मिल जाए, तो हम आप पर फिर से विचार कर सकते हैं।",
      },
      OUTSIDE_TERRITORY: {
        en: "pin {pin} is outside the areas we are expanding into right now. We will contact you if we add it.",
        kn: "ಪಿನ್ {pin} ಸದ್ಯ ನಾವು ವಿಸ್ತರಿಸುತ್ತಿರುವ ಪ್ರದೇಶಗಳ ಹೊರಗಿದೆ. ಅದನ್ನು ಸೇರಿಸಿದರೆ ನಾವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತೇವೆ.",
        hi: "पिन {pin} अभी उन इलाकों से बाहर है जहाँ हम विस्तार कर रहे हैं। इसे जोड़ने पर हम आपसे संपर्क करेंगे।",
      },
      MANAGER: {
        en: "our team has placed your application on the waitlist for now. We will contact you if anything changes.",
        kn: "ನಮ್ಮ ತಂಡವು ಸದ್ಯಕ್ಕೆ ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಕಾಯುವ ಪಟ್ಟಿಯಲ್ಲಿ ಇರಿಸಿದೆ. ಏನಾದರೂ ಬದಲಾದರೆ ನಾವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತೇವೆ.",
        hi: "हमारी टीम ने अभी आपका आवेदन प्रतीक्षा सूची में रखा है। कुछ बदलने पर हम आपसे संपर्क करेंगे।",
      },
    };
    const key = d.manager ? "MANAGER" : (d.waitReason ?? "OUTRANKED");
    lines[lines.length - 1] += " " + fill(reason[key][l], v);
  } else {
    // Declined
    const tier: Tier | null = a.city ? CITIES[a.city].tier : null;
    const min = tier ? ctx.config.tierMinimum[tier] : 0;
    const inv = a.investmentLakh ?? 0;
    const fits = ([1, 2, 3] as Tier[]).filter((t) => inv >= ctx.config.tierMinimum[t]);
    const fitTier = fits.length ? fits[0] : null;
    const fitCities = fitTier
      ? (Object.keys(CITIES) as City[])
          .filter((c) => CITIES[c].tier === fitTier)
          .slice(0, 2)
          .map((c) => cityName(c, l))
          .join(l === "en" ? " or " : AND[l])
      : "";
    const v = { id: d.appId, city: cityName(a.city, l), min, inv, t: fitTier ?? "", cities: fitCities, tmin: fitTier ? ctx.config.tierMinimum[fitTier] : "", low: ctx.config.tierMinimum[3] };
    if (d.manager) {
      lines.push(
        fill(
          {
            en: "Thank you for applying ({id}). After review, we are unable to take your application forward right now (Declined).",
            kn: "ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು ({id}). ಪರಿಶೀಲನೆಯ ನಂತರ, ಸದ್ಯ ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಮುಂದುವರಿಸಲು ನಮಗೆ ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ (Declined).",
            hi: "आवेदन करने के लिए धन्यवाद ({id})। समीक्षा के बाद, अभी हम आपका आवेदन आगे नहीं बढ़ा पा रहे हैं (Declined)।",
          }[l],
          v,
        ),
      );
    } else {
      lines.push(
        fill(
          {
            en: "Thank you for applying ({id}). We are unable to approve your application right now (Declined): the minimum investment for {city} is ₹{min} lakh, and your application shows ₹{inv} lakh.",
            kn: "ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು ({id}). ಸದ್ಯ ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಅನುಮೋದಿಸಲು ನಮಗೆ ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ (Declined): {city} ನಲ್ಲಿ ಕನಿಷ್ಠ ಹೂಡಿಕೆ ₹{min} ಲಕ್ಷ, ಆದರೆ ನಿಮ್ಮ ಅರ್ಜಿಯಲ್ಲಿ ₹{inv} ಲಕ್ಷ ಇದೆ.",
            hi: "आवेदन करने के लिए धन्यवाद ({id})। अभी हम आपका आवेदन स्वीकार नहीं कर पा रहे हैं (Declined): {city} में न्यूनतम निवेश ₹{min} लाख है, और आपके आवेदन में ₹{inv} लाख है।",
          }[l],
          v,
        ),
      );
      lines.push(
        fill(
          fitTier
            ? {
                en: "₹{inv} lakh fits our Tier {t} cities such as {cities}, where the minimum is ₹{tmin} lakh. You are welcome to apply there, or here again with ₹{min} lakh.",
                kn: "₹{inv} ಲಕ್ಷ ಹೂಡಿಕೆಯು {cities} ನಂತಹ ನಮ್ಮ ಶ್ರೇಣಿ {t} ನಗರಗಳಿಗೆ ಸೂಕ್ತವಾಗಿದೆ (ಕನಿಷ್ಠ ₹{tmin} ಲಕ್ಷ). ಅಲ್ಲಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು, ಅಥವಾ ₹{min} ಲಕ್ಷದೊಂದಿಗೆ ಇಲ್ಲಿ ಮತ್ತೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಬಹುದು.",
                hi: "₹{inv} लाख का निवेश हमारे टियर {t} शहरों, जैसे {cities}, के लिए सही है (न्यूनतम ₹{tmin} लाख)। आप वहाँ आवेदन कर सकते हैं, या ₹{min} लाख के साथ यहाँ फिर से आवेदन कर सकते हैं।",
              }[l]
            : {
                en: "You are welcome to apply again when ₹{low} lakh or more is available.",
                kn: "₹{low} ಲಕ್ಷ ಅಥವಾ ಹೆಚ್ಚು ಲಭ್ಯವಾದಾಗ ಮತ್ತೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಸ್ವಾಗತ.",
                hi: "₹{low} लाख या उससे ज़्यादा उपलब्ध होने पर आप फिर से आवेदन कर सकते हैं।",
              }[l],
          v,
        ),
      );
    }
  }
  if (d.status !== "On hold") lines.push(REPLY[l]);
  lines.push(`— ${SIGN_OFF[l]}`);
  return lines.join("\n\n");
}

/** A message must name the application and its decision word (used to validate AI-polished text). */
export function messageIsValid(text: string, d: Decision): boolean {
  return text.includes(d.appId) && text.includes(d.status);
}

/** Recruitment post for a territory with unfilled slots (SPEC §16.4). */
export function recruitmentPost(
  g: { territoryId: string; city: string | null; unfilled: number; freePins: { pin: string }[]; profile: { minLakh: number | null; recLakh: number | null; minSqft: number } },
  l: "en" | "kn",
): string {
  const city = (g.city ? cityName(g.city as City, l) : "") || g.territoryId;
  const pins = g.freePins.slice(0, 4).map((p) => p.pin).join(", ");
  const v = { city, ter: g.territoryId, n: g.unfilled, pins, min: g.profile.minLakh ?? "", rec: g.profile.recLakh ?? "", sqft: g.profile.minSqft };
  return fill(
    l === "en"
      ? "We're looking for franchise partners in {city} ({ter}): {n} new store slot(s) are open in pin codes {pins}.\n\nYou'll need ₹{min}–{rec} lakh to invest and a ground-floor or mall space of at least {sqft} sq ft (we'll help you find one). Two or more years of running a shop is a plus, and full training is provided in Kannada, English or Hindi.\n\nInterested? Reply to this message with your name, area and pin code."
      : "{city} ({ter}) ನಲ್ಲಿ ಹೊಸ ಫ್ರಾಂಚೈಸಿ ಪಾಲುದಾರರನ್ನು ನಾವು ಹುಡುಕುತ್ತಿದ್ದೇವೆ: ಪಿನ್ ಕೋಡ್‌ಗಳು {pins} ನಲ್ಲಿ {n} ಹೊಸ ಅಂಗಡಿಗಳಿಗೆ ಅವಕಾಶವಿದೆ.\n\n₹{min}–{rec} ಲಕ್ಷ ಹೂಡಿಕೆ ಮತ್ತು ಕನಿಷ್ಠ {sqft} ಚದರ ಅಡಿಯ ನೆಲ ಮಹಡಿ ಅಥವಾ ಮಾಲ್ ಸ್ಥಳ ಬೇಕು (ಸ್ಥಳ ಹುಡುಕಲು ನಾವು ಸಹಾಯ ಮಾಡುತ್ತೇವೆ). ಅಂಗಡಿ ನಡೆಸಿದ ಎರಡು ಅಥವಾ ಹೆಚ್ಚು ವರ್ಷಗಳ ಅನುಭವ ಇದ್ದರೆ ಉತ್ತಮ. ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಹಿಂದಿಯಲ್ಲಿ ಸಂಪೂರ್ಣ ತರಬೇತಿ ನೀಡಲಾಗುತ್ತದೆ.\n\nಆಸಕ್ತಿ ಇದೆಯೇ? ನಿಮ್ಮ ಹೆಸರು, ಪ್ರದೇಶ ಮತ್ತು ಪಿನ್ ಕೋಡ್‌ನೊಂದಿಗೆ ಈ ಸಂದೇಶಕ್ಕೆ ಉತ್ತರಿಸಿ.",
    v,
  );
}

/** Onboarding stage names for the partner page. */
export const STAGE_TEXT: Record<string, T3> = {
  welcome: { en: "Welcome call and documents", kn: "ಸ್ವಾಗತ ಕರೆ ಮತ್ತು ದಾಖಲೆಗಳು", hi: "स्वागत कॉल और दस्तावेज़" },
  site_audit: { en: "Site audit visit", kn: "ಸ್ಥಳ ಪರಿಶೀಲನಾ ಭೇಟಿ", hi: "जगह का निरीक्षण" },
  site_search: { en: "Site search with our checklist", kn: "ನಮ್ಮ ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯೊಂದಿಗೆ ಸ್ಥಳ ಹುಡುಕಾಟ", hi: "हमारी चेकलिस्ट के साथ जगह की तलाश" },
  agreement: { en: "Franchise agreement and fee", kn: "ಫ್ರಾಂಚೈಸಿ ಒಪ್ಪಂದ ಮತ್ತು ಶುಲ್ಕ", hi: "फ्रैंचाइज़ी अनुबंध और शुल्क" },
  fitout: { en: "Store design and fit-out", kn: "ಅಂಗಡಿ ವಿನ್ಯಾಸ ಮತ್ತು ಒಳಾಂಗಣ ಕೆಲಸ", hi: "स्टोर डिज़ाइन और फिट-आउट" },
  hiring: { en: "Hiring 2–3 staff", kn: "2–3 ಸಿಬ್ಬಂದಿ ನೇಮಕ", hi: "2–3 कर्मचारियों की भर्ती" },
  training: { en: "Training", kn: "ತರಬೇತಿ", hi: "प्रशिक्षण" },
  launch: { en: "Stock, billing setup and launch marketing", kn: "ದಾಸ್ತಾನು, ಬಿಲ್ಲಿಂಗ್ ಸಿದ್ಧತೆ ಮತ್ತು ಆರಂಭಿಕ ಪ್ರಚಾರ", hi: "स्टॉक, बिलिंग सेटअप और लॉन्च मार्केटिंग" },
  opening: { en: "Opening day", kn: "ಉದ್ಘಾಟನಾ ದಿನ", hi: "उद्घाटन दिवस" },
};

/** Pre-opening go/no-go checklist (SPEC §16.11). */
export const READINESS: { key: string; text: T3 }[] = [
  { key: "agreement_signed", text: { en: "Franchise agreement signed", kn: "ಫ್ರಾಂಚೈಸಿ ಒಪ್ಪಂದಕ್ಕೆ ಸಹಿ", hi: "फ्रैंचाइज़ी अनुबंध पर हस्ताक्षर" } },
  { key: "fitout_done", text: { en: "Fit-out complete", kn: "ಒಳಾಂಗಣ ಕೆಲಸ ಪೂರ್ಣ", hi: "फिट-आउट पूरा" } },
  { key: "staff_hired", text: { en: "At least 2 staff hired", kn: "ಕನಿಷ್ಠ 2 ಸಿಬ್ಬಂದಿ ನೇಮಕ", hi: "कम से कम 2 कर्मचारी भर्ती" } },
  { key: "training_passed", text: { en: "Training and checks passed", kn: "ತರಬೇತಿ ಮತ್ತು ಪರೀಕ್ಷೆಗಳಲ್ಲಿ ಉತ್ತೀರ್ಣ", hi: "प्रशिक्षण और जाँच पास" } },
  { key: "pos_live", text: { en: "Billing system (POS) live", kn: "ಬಿಲ್ಲಿಂಗ್ ವ್ಯವಸ್ಥೆ (POS) ಸಿದ್ಧ", hi: "बिलिंग सिस्टम (POS) चालू" } },
  { key: "stock_received", text: { en: "Opening stock received", kn: "ಆರಂಭಿಕ ದಾಸ್ತಾನು ಬಂದಿದೆ", hi: "शुरुआती स्टॉक मिल गया" } },
  { key: "launch_planned", text: { en: "Local launch planned", kn: "ಸ್ಥಳೀಯ ಉದ್ಘಾಟನಾ ಪ್ರಚಾರ ಯೋಜಿತ", hi: "स्थानीय लॉन्च की योजना तैयार" } },
];

export const PARTNER_PAGE: Record<string, T3> = {
  checklistHelp: {
    en: "Tick each item when it's done. Our team sees your ticks straight away.",
    kn: "ಪ್ರತಿ ಕೆಲಸ ಮುಗಿದಾಗ ಗುರುತು ಹಾಕಿ. ನಮ್ಮ ತಂಡಕ್ಕೆ ತಕ್ಷಣ ಕಾಣುತ್ತದೆ.",
    hi: "हर काम पूरा होने पर टिक करें। हमारी टीम को तुरंत दिख जाता है।",
  },
  yourApplication: { en: "Your application", kn: "ನಿಮ್ಮ ಅರ್ಜಿ", hi: "आपका आवेदन" },
  decision: { en: "Decision", kn: "ನಿರ್ಧಾರ", hi: "निर्णय" },
  message: { en: "Our message to you", kn: "ನಿಮಗೆ ನಮ್ಮ ಸಂದೇಶ", hi: "आपके लिए हमारा संदेश" },
  timeline: { en: "Your path to opening", kn: "ಅಂಗಡಿ ಉದ್ಘಾಟನೆಯವರೆಗಿನ ಹಂತಗಳು", hi: "स्टोर खुलने तक के कदम" },
  opening: { en: "Expected opening", kn: "ನಿರೀಕ್ಷಿತ ಉದ್ಘಾಟನೆ", hi: "अनुमानित उद्घाटन" },
  training: { en: "How we'll prepare you to run the store", kn: "ಅಂಗಡಿ ನಡೆಸಲು ನಾವು ನಿಮ್ಮನ್ನು ಹೇಗೆ ಸಿದ್ಧಪಡಿಸುತ್ತೇವೆ", hi: "स्टोर चलाने के लिए हम आपको कैसे तैयार करेंगे" },
  checklist: { en: "Before opening day", kn: "ಉದ್ಘಾಟನಾ ದಿನದ ಮೊದಲು", hi: "उद्घाटन से पहले" },
  privacy: {
    en: "This page shows only your own application. Reply to our WhatsApp message with any questions.",
    kn: "ಈ ಪುಟದಲ್ಲಿ ನಿಮ್ಮ ಅರ್ಜಿಯ ವಿವರಗಳು ಮಾತ್ರ ಇವೆ. ಯಾವುದೇ ಪ್ರಶ್ನೆಗಳಿದ್ದರೆ ನಮ್ಮ WhatsApp ಸಂದೇಶಕ್ಕೆ ಉತ್ತರಿಸಿ.",
    hi: "इस पेज पर सिर्फ़ आपके आवेदन की जानकारी है। कोई सवाल हो तो हमारे WhatsApp संदेश का जवाब दें।",
  },
  notFound: { en: "This link has expired or doesn't exist.", kn: "ಈ ಲಿಂಕ್ ಅವಧಿ ಮೀರಿದೆ ಅಥವಾ ಅಸ್ತಿತ್ವದಲ್ಲಿಲ್ಲ.", hi: "यह लिंक समाप्त हो गया है या मौजूद नहीं है।" },
  weeks: { en: "weeks", kn: "ವಾರಗಳು", hi: "हफ़्ते" },
  sharedOn: { en: "Shared on", kn: "ಹಂಚಿಕೊಂಡ ದಿನಾಂಕ:", hi: "साझा करने की तारीख़:" },
};
