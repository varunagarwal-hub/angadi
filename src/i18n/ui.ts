// Interface language (English, Hindi, Kannada) for everything the app itself says.
// Decisions and their reasons are written by the rules engine in English; in Hindi or Kannada the dossier
// can show an AI translation beside the English original (marked as such).
import { create } from "zustand";
import type { Lang } from "./templates";

export type UiLang = Lang;

const KEY = "angadi-ui-lang";

function initial(): UiLang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "en" || v === "hi" || v === "kn") return v;
  } catch {
    /* private mode */
  }
  return "en";
}

export const useUiLang = create<{ lang: UiLang; set: (l: UiLang) => void }>((set) => ({
  lang: typeof window === "undefined" ? "en" : initial(),
  set: (lang) => {
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* ignore */
    }
    if (typeof document !== "undefined") document.documentElement.lang = lang === "en" ? "en" : lang;
    set({ lang });
  },
}));

if (typeof document !== "undefined") document.documentElement.lang = useUiLang.getState().lang;

export const BRAND: Record<UiLang, string> = { en: "Namma Angadi", hi: "नम्मा अंगडी", kn: "ನಮ್ಮ ಅಂಗಡಿ" };
export const LANG_NAMES: Record<UiLang, string> = { en: "English", hi: "हिंदी", kn: "ಕನ್ನಡ" };

type T3 = Record<UiLang, string>;
const S = <K extends string>(o: Record<K, T3>) => o;

export const UI = S({
  // Brand and landing
  tagline: { en: "Franchise expansion desk", hi: "फ्रैंचाइज़ी विस्तार डेस्क", kn: "ಫ್ರಾಂಚೈಸಿ ವಿಸ್ತರಣಾ ಡೆಸ್ಕ್" },
  pill: { en: "Rules decide. AI assists. Managers confirm.", hi: "नियम तय करते हैं। AI मदद करता है। मैनेजर पक्का करते हैं।", kn: "ನಿಯಮಗಳು ನಿರ್ಧರಿಸುತ್ತವೆ. AI ಸಹಾಯ ಮಾಡುತ್ತದೆ. ವ್ಯವಸ್ಥಾಪಕರು ದೃಢಪಡಿಸುತ್ತಾರೆ." },
  heroA: { en: "Turn franchise applications into", hi: "फ्रैंचाइज़ी आवेदनों को", kn: "ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿಗಳನ್ನು" },
  heroB: { en: "decided, ready-to-open stores.", hi: "तय, खुलने को तैयार स्टोर में बदलें।", kn: "ನಿರ್ಧಾರಗೊಂಡ, ತೆರೆಯಲು ಸಿದ್ಧ ಅಂಗಡಿಗಳಾಗಿ ಬದಲಿಸಿ." },
  bentoTitle: { en: "From a spreadsheet to opening day", hi: "स्प्रेडशीट से उद्घाटन के दिन तक", kn: "ಸ್ಪ್ರೆಡ್‌ಶೀಟ್‌ನಿಂದ ಉದ್ಘಾಟನಾ ದಿನದವರೆಗೆ" },
  b1: { en: "Reads the file you already use", hi: "वही फ़ाइल पढ़ता है जो आप इस्तेमाल करते हैं", kn: "ನೀವು ಬಳಸುವ ಫೈಲ್ ಅನ್ನೇ ಓದುತ್ತದೆ" },
  b1Body: { en: "Messy amounts, cities and dates are cleaned, and every gap is named.", hi: "गड़बड़ रकम, शहर और तारीख़ें ठीक होती हैं, और हर कमी का नाम बताया जाता है।", kn: "ಗೊಂದಲದ ಮೊತ್ತ, ನಗರ, ದಿನಾಂಕಗಳನ್ನು ಸರಿಪಡಿಸಿ, ಪ್ರತಿ ಕೊರತೆಯನ್ನು ಹೆಸರಿಸಲಾಗುತ್ತದೆ." },
  b2: { en: "Rules decide in under a second", hi: "नियम एक सेकंड से कम में तय करते हैं", kn: "ನಿಯಮಗಳು ಒಂದು ಸೆಕೆಂಡಿನೊಳಗೆ ನಿರ್ಧರಿಸುತ್ತವೆ" },
  b2Body: { en: "Same file, same answer. Every point has a reason you can read.", hi: "एक ही फ़ाइल, एक ही नतीजा। हर अंक का कारण पढ़ा जा सकता है।", kn: "ಒಂದೇ ಫೈಲ್, ಒಂದೇ ಉತ್ತರ. ಪ್ರತಿ ಅಂಕಕ್ಕೂ ಓದಬಹುದಾದ ಕಾರಣವಿದೆ." },
  b3: { en: "One store per pin, on the map", hi: "हर पिन में एक स्टोर, नक्शे पर", kn: "ಪ್ರತಿ ಪಿನ್‌ಗೆ ಒಂದು ಅಂಗಡಿ, ನಕ್ಷೆಯಲ್ಲಿ" },
  b3Body: { en: "Slots, existing stores and confirmed partners are respected in every upload.", hi: "हर अपलोड में स्लॉट, मौजूदा स्टोर और पक्के पार्टनर का ध्यान रखा जाता है।", kn: "ಪ್ರತಿ ಅಪ್‌ಲೋಡ್‌ನಲ್ಲೂ ಸ್ಥಾನಗಳು, ಈಗಿರುವ ಅಂಗಡಿಗಳು ಮತ್ತು ದೃಢೀಕರಿಸಿದ ಪಾಲುದಾರರನ್ನು ಗೌರವಿಸಲಾಗುತ್ತದೆ." },
  b4: { en: "Onboarding tracked to opening day", hi: "उद्घाटन तक ऑनबोर्डिंग ट्रैक", kn: "ಉದ್ಘಾಟನೆಯವರೆಗೆ ಆನ್‌ಬೋರ್ಡಿಂಗ್ ಟ್ರ್ಯಾಕ್" },
  b4Body: { en: "Confirm a partner and every task, due date and action is kept.", hi: "पार्टनर पक्का करें, और हर काम, तारीख़ और कार्रवाई दर्ज रहती है।", kn: "ಪಾಲುದಾರರನ್ನು ದೃಢೀಕರಿಸಿ, ಪ್ರತಿ ಕೆಲಸ, ದಿನಾಂಕ ಮತ್ತು ಕ್ರಮ ದಾಖಲಾಗುತ್ತದೆ." },
  deskPill: { en: "partners in onboarding", hi: "पार्टनर ऑनबोर्डिंग में", kn: "ಪಾಲುದಾರರು ಆನ್‌ಬೋರ್ಡಿಂಗ್‌ನಲ್ಲಿ" },
  overdueShort: { en: "overdue", hi: "देर से", kn: "ತಡವಾಗಿದೆ" },
  heroTitle: {
    en: "Turn franchise applications into decided, ready-to-open stores.",
    hi: "फ्रैंचाइज़ी आवेदनों को तय, खुलने के लिए तैयार स्टोर में बदलें।",
    kn: "ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿಗಳನ್ನು ನಿರ್ಧಾರಗೊಂಡ, ತೆರೆಯಲು ಸಿದ್ಧ ಅಂಗಡಿಗಳಾಗಿ ಬದಲಿಸಿ.",
  },
  heroBody: {
    en: "Every application checked, every store placed pin by pin, and every decision explained, so your expansion team can act the same day.",
    hi: "हर आवेदन की जाँच, हर स्टोर पिन कोड के हिसाब से, और हर निर्णय का कारण, ताकि आपकी टीम उसी दिन काम कर सके।",
    kn: "ಪ್ರತಿ ಅರ್ಜಿಯ ಪರಿಶೀಲನೆ, ಪಿನ್ ಕೋಡ್ ಪ್ರಕಾರ ಪ್ರತಿ ಅಂಗಡಿ, ಮತ್ತು ಪ್ರತಿ ನಿರ್ಧಾರಕ್ಕೆ ಕಾರಣ, ನಿಮ್ಮ ತಂಡ ಅದೇ ದಿನ ಕೆಲಸ ಮಾಡಲು.",
  },
  step1: { en: "Upload", hi: "अपलोड करें", kn: "ಅಪ್‌ಲೋಡ್ ಮಾಡಿ" },
  step1Body: {
    en: "Drop the applications workbook. Applications, Territories and Existing stores are read as they are.",
    hi: "आवेदन वाली Excel फ़ाइल डालें। Applications, Territories और Existing stores शीट जैसी हैं वैसी पढ़ी जाती हैं।",
    kn: "ಅರ್ಜಿಗಳ Excel ಫೈಲ್ ಹಾಕಿ. Applications, Territories ಮತ್ತು Existing stores ಶೀಟ್‌ಗಳನ್ನು ಇದ್ದಂತೆಯೇ ಓದಲಾಗುತ್ತದೆ.",
  },
  step2: { en: "Review decisions", hi: "निर्णय देखें", kn: "ನಿರ್ಧಾರಗಳನ್ನು ನೋಡಿ" },
  step2Body: {
    en: "Every applicant gets one decision, plain reasons, a pin code and what would change it.",
    hi: "हर आवेदक को एक निर्णय, साफ़ कारण, पिन कोड और क्या बदलने से फ़ैसला बदलेगा, यह मिलता है।",
    kn: "ಪ್ರತಿ ಅರ್ಜಿದಾರರಿಗೆ ಒಂದು ನಿರ್ಧಾರ, ಸ್ಪಷ್ಟ ಕಾರಣ, ಪಿನ್ ಕೋಡ್ ಮತ್ತು ಏನು ಬದಲಾದರೆ ನಿರ್ಧಾರ ಬದಲಾಗುತ್ತದೆ ಎಂಬುದು ಸಿಗುತ್ತದೆ.",
  },
  step3: { en: "Ask or update", hi: "पूछें या बताएँ", kn: "ಕೇಳಿ ಅಥವಾ ತಿಳಿಸಿ" },
  step3Body: {
    en: "Ask “Why is APP-007 on hold?” or tell it something new. Everything re-decides instantly.",
    hi: "पूछें “APP-007 क्यों रुका है?” या कोई नई जानकारी दें। सब कुछ तुरंत दोबारा तय होता है।",
    kn: "“APP-007 ಯಾಕೆ ತಡೆಹಿಡಿಯಲಾಗಿದೆ?” ಎಂದು ಕೇಳಿ ಅಥವಾ ಹೊಸ ಮಾಹಿತಿ ನೀಡಿ. ಎಲ್ಲವೂ ತಕ್ಷಣ ಮರುನಿರ್ಧಾರವಾಗುತ್ತದೆ.",
  },
  drop: { en: "Drop the workbook here", hi: "फ़ाइल यहाँ डालें", kn: "ಫೈಲ್ ಅನ್ನು ಇಲ್ಲಿ ಹಾಕಿ" },
  dropNow: { en: "Drop to upload", hi: "अपलोड के लिए छोड़ें", kn: "ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಬಿಡಿ" },
  orChoose: { en: "or click to choose an .xlsx file", hi: "या .xlsx फ़ाइल चुनने के लिए क्लिक करें", kn: "ಅಥವಾ .xlsx ಫೈಲ್ ಆಯ್ಕೆ ಮಾಡಲು ಕ್ಲಿಕ್ ಮಾಡಿ" },
  loadSample: { en: "Load sample file", hi: "नमूना फ़ाइल खोलें", kn: "ಮಾದರಿ ಫೈಲ್ ತೆರೆಯಿರಿ" },
  downloadTemplate: { en: "Download blank template", hi: "ख़ाली टेम्पलेट डाउनलोड करें", kn: "ಖಾಲಿ ಟೆಂಪ್ಲೇಟ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ" },
  privacy: {
    en: "Your file is processed in your browser. A private copy is saved so you can reopen it from its link. Only free-text answers are sent to our AI helper.",
    hi: "आपकी फ़ाइल आपके ब्राउज़र में ही प्रोसेस होती है। एक निजी कॉपी सेव होती है ताकि आप उसे उसके लिंक से फिर खोल सकें। सिर्फ़ लिखित जवाब AI सहायक को भेजे जाते हैं।",
    kn: "ನಿಮ್ಮ ಫೈಲ್ ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನಲ್ಲೇ ಪ್ರಕ್ರಿಯೆಗೊಳ್ಳುತ್ತದೆ. ಅದರ ಲಿಂಕ್‌ನಿಂದ ಮತ್ತೆ ತೆರೆಯಲು ಖಾಸಗಿ ಪ್ರತಿ ಉಳಿಯುತ್ತದೆ. ಬರೆದ ಉತ್ತರಗಳನ್ನು ಮಾತ್ರ AI ಸಹಾಯಕನಿಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.",
  },
  rulesTitle: { en: "Rules we never break", hi: "नियम जो कभी नहीं टूटते", kn: "ಎಂದಿಗೂ ಮುರಿಯದ ನಿಯಮಗಳು" },
  rule1: { en: "One store per pin code", hi: "एक पिन कोड में एक ही स्टोर", kn: "ಒಂದು ಪಿನ್ ಕೋಡ್‌ಗೆ ಒಂದೇ ಅಂಗಡಿ" },
  rule1Body: { en: "Two new stores never share a pin.", hi: "दो नए स्टोर कभी एक पिन में नहीं।", kn: "ಎರಡು ಹೊಸ ಅಂಗಡಿಗಳು ಒಂದೇ ಪಿನ್‌ನಲ್ಲಿ ಎಂದಿಗೂ ಇಲ್ಲ." },
  rule2: { en: "No store on an existing store's pin", hi: "मौजूदा स्टोर के पिन पर कोई नया स्टोर नहीं", kn: "ಈಗಿರುವ ಅಂಗಡಿಯ ಪಿನ್‌ನಲ್ಲಿ ಹೊಸ ಅಂಗಡಿ ಇಲ್ಲ" },
  rule2Body: { en: "Pins with one of our stores are blocked.", hi: "जिन पिन में हमारा स्टोर है, वे बंद हैं।", kn: "ನಮ್ಮ ಅಂಗಡಿ ಇರುವ ಪಿನ್‌ಗಳು ಮುಚ್ಚಲಾಗಿದೆ." },
  rule3: { en: "Never more stores than open slots", hi: "खुले स्लॉट से ज़्यादा स्टोर कभी नहीं", kn: "ಖಾಲಿ ಸ್ಥಾನಗಳಿಗಿಂತ ಹೆಚ್ಚು ಅಂಗಡಿಗಳು ಎಂದಿಗೂ ಇಲ್ಲ" },
  rule3Body: { en: "Each territory's slot count is a hard cap.", hi: "हर क्षेत्र की स्लॉट संख्या पक्की सीमा है।", kn: "ಪ್ರತಿ ಪ್ರದೇಶದ ಸ್ಥಾನಗಳ ಸಂಖ್ಯೆ ಕಟ್ಟುನಿಟ್ಟಿನ ಮಿತಿ." },
  rulesNote: {
    en: "Decisions come from fixed rules, so the same file always gives the same answer. AI only helps read free text and write messages, and the app works fully without it.",
    hi: "निर्णय तय नियमों से होते हैं, इसलिए एक ही फ़ाइल हमेशा एक ही नतीजा देती है। AI सिर्फ़ लिखा हुआ पढ़ने और संदेश लिखने में मदद करता है, और ऐप उसके बिना भी पूरी तरह चलता है।",
    kn: "ನಿರ್ಧಾರಗಳು ನಿಗದಿತ ನಿಯಮಗಳಿಂದ ಬರುತ್ತವೆ, ಹಾಗಾಗಿ ಒಂದೇ ಫೈಲ್ ಯಾವಾಗಲೂ ಒಂದೇ ಉತ್ತರ ಕೊಡುತ್ತದೆ. AI ಬರಹ ಓದಲು ಮತ್ತು ಸಂದೇಶ ಬರೆಯಲು ಮಾತ್ರ ಸಹಾಯ ಮಾಡುತ್ತದೆ; ಅದಿಲ್ಲದೆಯೂ ಆ್ಯಪ್ ಸಂಪೂರ್ಣ ಕೆಲಸ ಮಾಡುತ್ತದೆ.",
  },
  statDecided: { en: "applications decided per second", hi: "आवेदन प्रति सेकंड तय", kn: "ಅರ್ಜಿಗಳು ಪ್ರತಿ ಸೆಕೆಂಡಿಗೆ ನಿರ್ಧಾರ" },
  statRules: { en: "pin-rule breaks, ever", hi: "पिन-नियम कभी नहीं टूटा", kn: "ಪಿನ್ ನಿಯಮ ಮುರಿದದ್ದು, ಎಂದಿಗೂ" },
  statLangs: { en: "languages for partners", hi: "पार्टनर के लिए भाषाएँ", kn: "ಪಾಲುದಾರರಿಗೆ ಭಾಷೆಗಳು" },
  flowExcel: { en: "Excel", hi: "Excel", kn: "Excel" },
  flowRules: { en: "Rules engine", hi: "नियम इंजन", kn: "ನಿಯಮ ಎಂಜಿನ್" },
  flowStores: { en: "Ready-to-open stores", hi: "खुलने को तैयार स्टोर", kn: "ತೆರೆಯಲು ಸಿದ್ಧ ಅಂಗಡಿಗಳು" },

  // Header and workspace
  applications: { en: "applications", hi: "आवेदन", kn: "ಅರ್ಜಿಗಳು" },
  territories: { en: "territories", hi: "क्षेत्र", kn: "ಪ್ರದೇಶಗಳು" },
  rulesPassed: { en: "Rules check passed", hi: "नियम जाँच पास", kn: "ನಿಯಮ ಪರಿಶೀಲನೆ ಯಶಸ್ವಿ" },
  rulesFailed: { en: "Rules check failed", hi: "नियम जाँच विफल", kn: "ನಿಯಮ ಪರಿಶೀಲನೆ ವಿಫಲ" },
  checkedAfter: { en: "Checked after every change", hi: "हर बदलाव के बाद जाँचा गया", kn: "ಪ್ರತಿ ಬದಲಾವಣೆಯ ನಂತರ ಪರಿಶೀಲಿಸಲಾಗಿದೆ" },
  saved: { en: "Saved", hi: "सेव हो गया", kn: "ಉಳಿಸಲಾಗಿದೆ" },
  saving: { en: "Saving…", hi: "सेव हो रहा है…", kn: "ಉಳಿಸಲಾಗುತ್ತಿದೆ…" },
  savingPaused: { en: "Saving paused", hi: "सेव रुका है", kn: "ಉಳಿಸುವಿಕೆ ವಿರಾಮ" },
  guide: { en: "Guide", hi: "गाइड", kn: "ಮಾರ್ಗದರ್ಶಿ" },
  settings: { en: "Settings", hi: "सेटिंग्स", kn: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು" },
  history: { en: "History", hi: "इतिहास", kn: "ಇತಿಹಾಸ" },
  export: { en: "Export", hi: "एक्सपोर्ट", kn: "ರಫ್ತು" },
  newFile: { en: "New file", hi: "नई फ़ाइल", kn: "ಹೊಸ ಫೈಲ್" },
  language: { en: "Language", hi: "भाषा", kn: "ಭಾಷೆ" },
  queue: { en: "Queue", hi: "सूची", kn: "ಪಟ್ಟಿ" },
  map: { en: "Map", hi: "नक्शा", kn: "ನಕ್ಷೆ" },
  territoriesTab: { en: "Territories", hi: "क्षेत्र", kn: "ಪ್ರದೇಶಗಳು" },
  actions: { en: "Actions", hi: "काम", kn: "ಕೆಲಸಗಳು" },
  pipeline: { en: "Pipeline", hi: "पाइपलाइन", kn: "ಪೈಪ್‌ಲೈನ್" },
  search: { en: "Search name, ID, pin or territory", hi: "नाम, ID, पिन या क्षेत्र खोजें", kn: "ಹೆಸರು, ID, ಪಿನ್ ಅಥವಾ ಪ್ರದೇಶ ಹುಡುಕಿ" },
  shown: { en: "shown", hi: "दिख रहे हैं", kn: "ತೋರಿಸಲಾಗಿದೆ" },
  of: { en: "of", hi: "में से", kn: "ರಲ್ಲಿ" },
  clearFilters: { en: "Clear filters", hi: "फ़िल्टर हटाएँ", kn: "ಫಿಲ್ಟರ್ ತೆಗೆಯಿರಿ" },
  keysHint: { en: "Use ↑ and ↓ to move, Enter to open.", hi: "↑ और ↓ से चलें, Enter से खोलें।", kn: "↑ ಮತ್ತು ↓ ಬಳಸಿ, Enter ಒತ್ತಿ ತೆರೆಯಿರಿ." },
  noMatch: { en: "No applications match this filter.", hi: "इस फ़िल्टर से कोई आवेदन मेल नहीं खाता।", kn: "ಈ ಫಿಲ್ಟರ್‌ಗೆ ಯಾವುದೇ ಅರ್ಜಿ ಹೊಂದುವುದಿಲ್ಲ." },
  closeCall: { en: "Close call", hi: "क़रीबी मुक़ाबला", kn: "ಸಮೀಪ ಸ್ಪರ್ಧೆ" },
  sensitive: { en: "Sensitive", hi: "संवेदनशील", kn: "ಸೂಕ್ಷ್ಮ" },
  byManager: { en: "Decided by manager", hi: "मैनेजर का निर्णय", kn: "ವ್ಯವಸ್ಥಾಪಕರ ನಿರ್ಧಾರ" },
  fileHealth: { en: "File health", hi: "फ़ाइल की स्थिति", kn: "ಫೈಲ್ ಸ್ಥಿತಿ" },
  details: { en: "Details", hi: "विवरण", kn: "ವಿವರಗಳು" },
  hide: { en: "Hide", hi: "छिपाएँ", kn: "ಮರೆಮಾಡಿ" },

  // Dossier
  why: { en: "Why", hi: "क्यों", kn: "ಏಕೆ" },
  whatNext: { en: "What next", hi: "आगे क्या", kn: "ಮುಂದೇನು" },
  plan: { en: "Plan", hi: "योजना", kn: "ಯೋಜನೆ" },
  training: { en: "Training", hi: "प्रशिक्षण", kn: "ತರಬೇತಿ" },
  message: { en: "Message", hi: "संदेश", kn: "ಸಂದೇಶ" },
  data: { en: "Data", hi: "डेटा", kn: "ಡೇಟಾ" },
  share: { en: "Share with partner", hi: "पार्टनर से साझा करें", kn: "ಪಾಲುದಾರರೊಂದಿಗೆ ಹಂಚಿಕೊಳ್ಳಿ" },
  score: { en: "Score", hi: "स्कोर", kn: "ಅಂಕ" },
  rank: { en: "Rank", hi: "रैंक", kn: "ಸ್ಥಾನ" },
  nextInLine: { en: "Next in line", hi: "अगला नंबर", kn: "ಮುಂದಿನ ಸರದಿ" },
  assignedPin: { en: "Assigned pin", hi: "तय पिन", kn: "ನಿಗದಿತ ಪಿನ್" },
  requestedPin: { en: "Requested pin", hi: "माँगा गया पिन", kn: "ಕೇಳಿದ ಪಿನ್" },
  newPin: { en: "New pin assigned", hi: "नया पिन दिया गया", kn: "ಹೊಸ ಪಿನ್ ನೀಡಲಾಗಿದೆ" },
  reasons: { en: "Reasons", hi: "कारण", kn: "ಕಾರಣಗಳು" },
  wouldChange: { en: "What would change this", hi: "क्या बदलने से फ़ैसला बदलेगा", kn: "ಏನು ಬದಲಾದರೆ ನಿರ್ಧಾರ ಬದಲಾಗುತ್ತದೆ" },
  competition: { en: "Competition", hi: "मुक़ाबला", kn: "ಸ್ಪರ್ಧೆ" },
  readiness: { en: "Readiness score", hi: "तैयारी स्कोर", kn: "ಸಿದ್ಧತೆ ಅಂಕ" },
  selectApp: { en: "Select an application to see its decision and why.", hi: "निर्णय और कारण देखने के लिए कोई आवेदन चुनें।", kn: "ನಿರ್ಧಾರ ಮತ್ತು ಕಾರಣ ನೋಡಲು ಒಂದು ಅರ್ಜಿ ಆಯ್ಕೆಮಾಡಿ." },
  aiTranslated: { en: "Translated by AI", hi: "AI द्वारा अनुवादित", kn: "AI ಅನುವಾದಿಸಿದೆ" },
  showOriginal: { en: "Show the English original", hi: "अंग्रेज़ी मूल देखें", kn: "ಇಂಗ್ಲಿಷ್ ಮೂಲ ನೋಡಿ" },
  showTranslation: { en: "Show the translation", hi: "अनुवाद देखें", kn: "ಅನುವಾದ ನೋಡಿ" },
  englishOnly: {
    en: "",
    hi: "निर्णय के कारण नियम इंजन अंग्रेज़ी में लिखता है।",
    kn: "ನಿರ್ಧಾರದ ಕಾರಣಗಳನ್ನು ನಿಯಮ ಎಂಜಿನ್ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಬರೆಯುತ್ತದೆ.",
  },

  // Command bar
  askPlaceholder: { en: "Ask about a decision or tell me something new…", hi: "किसी निर्णय के बारे में पूछें या कोई नई जानकारी दें…", kn: "ನಿರ್ಧಾರದ ಬಗ್ಗೆ ಕೇಳಿ ಅಥವಾ ಹೊಸ ಮಾಹಿತಿ ನೀಡಿ…" },
  send: { en: "Send", hi: "भेजें", kn: "ಕಳುಹಿಸಿ" },
  undo: { en: "Undo", hi: "वापस लें", kn: "ರದ್ದುಮಾಡಿ" },
  youAsked: { en: "You asked", hi: "आपने पूछा", kn: "ನೀವು ಕೇಳಿದ್ದು" },
  aiOffline: { en: "AI assist offline — rules engine running", hi: "AI सहायक बंद — नियम इंजन चालू", kn: "AI ಸಹಾಯಕ ಆಫ್ — ನಿಯಮ ಎಂಜಿನ್ ಚಾಲನೆಯಲ್ಲಿ" },

  // Map, health strip, sharing
  existingStore: { en: "Existing store", hi: "मौजूदा स्टोर", kn: "ಈಗಿರುವ ಅಂಗಡಿ" },
  samePinWanted: { en: "Same pin wanted", hi: "एक ही पिन की माँग", kn: "ಒಂದೇ ಪಿನ್ ಬೇಡಿಕೆ" },
  fileHealthLabel: { en: "File health:", hi: "फ़ाइल की स्थिति:", kn: "ಫೈಲ್ ಸ್ಥಿತಿ:" },
  shareBody: {
    en: "A private page in their language with this decision, the steps to opening, training and the checklist. No scores or other applicants.",
    hi: "उनकी भाषा में एक निजी पेज: यह निर्णय, स्टोर खुलने तक के कदम, प्रशिक्षण और चेकलिस्ट। कोई स्कोर या दूसरे आवेदक नहीं।",
    kn: "ಅವರ ಭಾಷೆಯಲ್ಲಿ ಖಾಸಗಿ ಪುಟ: ಈ ನಿರ್ಧಾರ, ಅಂಗಡಿ ತೆರೆಯುವ ಹಂತಗಳು, ತರಬೇತಿ ಮತ್ತು ಪರಿಶೀಲನಾ ಪಟ್ಟಿ. ಅಂಕಗಳು ಅಥವಾ ಇತರ ಅರ್ಜಿದಾರರು ಇಲ್ಲ.",
  },
  createLink: { en: "Create partner link", hi: "पार्टनर लिंक बनाएँ", kn: "ಪಾಲುದಾರ ಲಿಂಕ್ ರಚಿಸಿ" },
  creating: { en: "Creating…", hi: "बन रहा है…", kn: "ರಚಿಸಲಾಗುತ್ತಿದೆ…" },
  preferredLang: { en: "Preferred language", hi: "पसंदीदा भाषा", kn: "ಆದ್ಯತೆಯ ಭಾಷೆ" },
  messageNote: {
    en: "Written from fixed templates, so it always matches the decision. Email opens your mail app with a formal version (subject, greeting and signature). Nothing is sent until you choose to.",
    hi: "तय टेम्पलेट से लिखा गया, इसलिए हमेशा निर्णय से मेल खाता है। ईमेल आपके मेल ऐप में औपचारिक रूप (विषय, अभिवादन और हस्ताक्षर) के साथ खुलता है। आप भेजें तभी कुछ जाता है।",
    kn: "ನಿಗದಿತ ಮಾದರಿಗಳಿಂದ ಬರೆಯಲಾಗಿದೆ, ಹಾಗಾಗಿ ಯಾವಾಗಲೂ ನಿರ್ಧಾರಕ್ಕೆ ಹೊಂದುತ್ತದೆ. ಇಮೇಲ್ ನಿಮ್ಮ ಮೇಲ್ ಆ್ಯಪ್‌ನಲ್ಲಿ ಔಪಚಾರಿಕ ರೂಪದಲ್ಲಿ (ವಿಷಯ, ಶುಭಾಶಯ ಮತ್ತು ಸಹಿ) ತೆರೆಯುತ್ತದೆ. ನೀವು ಕಳುಹಿಸುವವರೆಗೆ ಏನೂ ಹೋಗುವುದಿಲ್ಲ.",
  },

  // Confirming and onboarding
  confirm: { en: "Confirm partner", hi: "पार्टनर पक्का करें", kn: "ಪಾಲುದಾರ ದೃಢೀಕರಿಸಿ" },
  confirmed: { en: "Confirmed", hi: "पक्का", kn: "ದೃಢೀಕರಿಸಲಾಗಿದೆ" },
  confirmHelp: {
    en: "Lock this decision and start tracking the partner's onboarding. Their pin stays taken in every later upload.",
    hi: "यह निर्णय पक्का करें और पार्टनर की ऑनबोर्डिंग ट्रैक करें। आगे की हर अपलोड में उनका पिन लिया हुआ रहेगा।",
    kn: "ಈ ನಿರ್ಧಾರವನ್ನು ಖಚಿತಪಡಿಸಿ ಮತ್ತು ಪಾಲುದಾರರ ಆನ್‌ಬೋರ್ಡಿಂಗ್ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ. ಮುಂದಿನ ಪ್ರತಿ ಅಪ್‌ಲೋಡ್‌ನಲ್ಲೂ ಅವರ ಪಿನ್ ಕಾಯ್ದಿರುತ್ತದೆ.",
  },
  openTracker: { en: "Open the onboarding tracker", hi: "ऑनबोर्डिंग ट्रैकर खोलें", kn: "ಆನ್‌ಬೋರ್ಡಿಂಗ್ ಟ್ರ್ಯಾಕರ್ ತೆರೆಯಿರಿ" },
  onboarding: { en: "Onboarding", hi: "ऑनबोर्डिंग", kn: "ಆನ್‌ಬೋರ್ಡಿಂಗ್" },
  noPartnersYet: { en: "No confirmed partners yet", hi: "अभी कोई पक्का पार्टनर नहीं", kn: "ಇನ್ನೂ ದೃಢೀಕರಿಸಿದ ಪಾಲುದಾರರಿಲ್ಲ" },
  noPartnersBody: {
    en: "Open an Approved or Conditional application and press Confirm. Its onboarding tasks, due dates and actions are tracked here, and its pin stays taken in every later upload.",
    hi: "कोई स्वीकृत या शर्तों वाला आवेदन खोलें और पक्का करें दबाएँ। उसके ऑनबोर्डिंग काम, तारीख़ें और कार्रवाइयाँ यहाँ ट्रैक होंगी, और उसका पिन आगे की हर अपलोड में लिया हुआ रहेगा।",
    kn: "ಅನುಮೋದಿತ ಅಥವಾ ಷರತ್ತುಬದ್ಧ ಅರ್ಜಿಯನ್ನು ತೆರೆದು ದೃಢೀಕರಿಸಿ ಒತ್ತಿ. ಅದರ ಆನ್‌ಬೋರ್ಡಿಂಗ್ ಕೆಲಸಗಳು, ದಿನಾಂಕಗಳು ಮತ್ತು ಕ್ರಮಗಳನ್ನು ಇಲ್ಲಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಲಾಗುತ್ತದೆ, ಮತ್ತು ಅದರ ಪಿನ್ ಮುಂದಿನ ಪ್ರತಿ ಅಪ್‌ಲೋಡ್‌ನಲ್ಲೂ ಕಾಯ್ದಿರುತ್ತದೆ.",
  },
  kpiConfirmed: { en: "Confirmed partners", hi: "पक्के पार्टनर", kn: "ದೃಢೀಕರಿಸಿದ ಪಾಲುದಾರರು" },
  kpiOnboarding: { en: "In onboarding", hi: "ऑनबोर्डिंग में", kn: "ಆನ್‌ಬೋರ್ಡಿಂಗ್‌ನಲ್ಲಿ" },
  kpiOverdue: { en: "Overdue tasks", hi: "देर वाले काम", kn: "ತಡವಾದ ಕೆಲಸಗಳು" },
  kpiOpen: { en: "Stores open", hi: "खुले स्टोर", kn: "ತೆರೆದ ಅಂಗಡಿಗಳು" },
  filterAll: { en: "All", hi: "सभी", kn: "ಎಲ್ಲಾ" },
  filterAttention: { en: "Needs attention", hi: "ध्यान चाहिए", kn: "ಗಮನ ಬೇಕು" },
  filterOpen: { en: "Open", hi: "खुले", kn: "ತೆರೆದ" },
  tasksDone: { en: "tasks done", hi: "काम पूरे", kn: "ಕೆಲಸ ಮುಗಿದಿದೆ" },
  nextUp: { en: "Next", hi: "अगला", kn: "ಮುಂದಿನದು" },
  confirmedOn: { en: "Confirmed on", hi: "पक्का किया", kn: "ದೃಢೀಕರಿಸಿದ ದಿನ" },
  tasks: { en: "Tasks and due dates", hi: "काम और तारीख़ें", kn: "ಕೆಲಸಗಳು ಮತ್ತು ದಿನಾಂಕಗಳು" },
  actionsTaken: { en: "Actions taken", hi: "की गई कार्रवाइयाँ", kn: "ತೆಗೆದುಕೊಂಡ ಕ್ರಮಗಳು" },
  logPlaceholder: { en: "Log an action, e.g. Called Suresh, KYC arriving Friday", hi: "कार्रवाई लिखें, जैसे सुरेश को फ़ोन किया", kn: "ಕ್ರಮ ಬರೆಯಿರಿ, ಉದಾ. ಸುರೇಶ್‌ಗೆ ಕರೆ ಮಾಡಿದೆ" },
  addNote: { en: "Add", hi: "जोड़ें", kn: "ಸೇರಿಸಿ" },
  undoConfirm: { en: "Undo confirmation", hi: "पक्का करना वापस लें", kn: "ದೃಢೀಕರಣ ರದ್ದುಮಾಡಿ" },
  removeFromDesk: { en: "Remove from the desk", hi: "डेस्क से हटाएँ", kn: "ಡೆಸ್ಕ್‌ನಿಂದ ತೆಗೆಯಿರಿ" },
  undoConfirmAsk: { en: "Unlock the decision and stop tracking?", hi: "निर्णय खोलें और ट्रैकिंग बंद करें?", kn: "ನಿರ್ಧಾರ ತೆರೆದು ಟ್ರ್ಯಾಕಿಂಗ್ ನಿಲ್ಲಿಸುವುದೇ?" },
  removeAsk: { en: "Free this pin and stop tracking?", hi: "यह पिन खाली करें और ट्रैकिंग बंद करें?", kn: "ಈ ಪಿನ್ ಮುಕ್ತಗೊಳಿಸಿ ಟ್ರ್ಯಾಕಿಂಗ್ ನಿಲ್ಲಿಸುವುದೇ?" },
  yesRemove: { en: "Yes, remove", hi: "हाँ, हटाएँ", kn: "ಹೌದು, ತೆಗೆಯಿರಿ" },
  keep: { en: "Keep", hi: "रहने दें", kn: "ಇರಲಿ" },
  entries: { en: "log entries", hi: "प्रविष्टियाँ", kn: "ದಾಖಲೆಗಳು" },
  deskLink: { en: "Copy desk link", hi: "डेस्क लिंक कॉपी करें", kn: "ಡೆಸ್ಕ್ ಲಿಂಕ್ ನಕಲಿಸಿ" },
  deskLinkHelp: {
    en: "Open this desk (confirmed partners and their onboarding) on another computer or browser.",
    hi: "यह डेस्क (पक्के पार्टनर और उनकी ऑनबोर्डिंग) दूसरे कंप्यूटर या ब्राउज़र में खोलें।",
    kn: "ಈ ಡೆಸ್ಕ್ ಅನ್ನು (ದೃಢೀಕರಿಸಿದ ಪಾಲುದಾರರು ಮತ್ತು ಅವರ ಆನ್‌ಬೋರ್ಡಿಂಗ್) ಇನ್ನೊಂದು ಕಂಪ್ಯೂಟರ್ ಅಥವಾ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ.",
  },

  confirmedEarlier: { en: "Confirmed earlier", hi: "पहले पक्का", kn: "ಹಿಂದೆ ದೃಢೀಕರಿಸಲಾಗಿದೆ" },

  filterMine: { en: "My partners", hi: "मेरे पार्टनर", kn: "ನನ್ನ ಪಾಲುದಾರರು" },
  youAre: { en: "You are", hi: "आप हैं", kn: "ನೀವು" },
  setYourName: { en: "Set your name", hi: "अपना नाम लिखें", kn: "ನಿಮ್ಮ ಹೆಸರು ಬರೆಯಿರಿ" },
  save: { en: "Save", hi: "सेव करें", kn: "ಉಳಿಸಿ" },
  lookedAfterBy: { en: "Looked after by", hi: "ज़िम्मेदार", kn: "ಜವಾಬ್ದಾರರು" },
  nobodyYet: { en: "Nobody yet", hi: "अभी कोई नहीं", kn: "ಇನ್ನೂ ಯಾರೂ ಇಲ್ಲ" },
  assignToMe: { en: "Assign to me", hi: "मुझे दें", kn: "ನನಗೆ ನೀಡಿ" },
  reminders: { en: "Reminders", hi: "याद दिलाने वाले काम", kn: "ನೆನಪುಗಳು" },
  overdue: { en: "Overdue", hi: "देर से", kn: "ತಡವಾಗಿದೆ" },
  dueToday: { en: "Due today", hi: "आज तक", kn: "ಇಂದು" },
  dueThisWeek: { en: "Due this week", hi: "इस हफ़्ते", kn: "ಈ ವಾರ" },
  onlyMine: { en: "Only mine", hi: "सिर्फ़ मेरे", kn: "ನನ್ನದು ಮಾತ್ರ" },
  emailList: { en: "Email this list", hi: "यह सूची ईमेल करें", kn: "ಈ ಪಟ್ಟಿಯನ್ನು ಇಮೇಲ್ ಮಾಡಿ" },
  emailListHelp: { en: "Opens your mail app with today's reminder list, ready to send to yourself or the team.", hi: "आज की सूची के साथ आपका मेल ऐप खुलता है।", kn: "ಇಂದಿನ ಪಟ್ಟಿಯೊಂದಿಗೆ ನಿಮ್ಮ ಮೇಲ್ ಆ್ಯಪ್ ತೆರೆಯುತ್ತದೆ." },
  nothingDue: { en: "Nothing is late or due this week.", hi: "इस हफ़्ते कुछ भी बाकी या देर से नहीं है।", kn: "ಈ ವಾರ ಯಾವುದೂ ತಡವಾಗಿಲ್ಲ ಅಥವಾ ಬಾಕಿ ಇಲ್ಲ." },
  daysLate: { en: "days late", hi: "दिन देर", kn: "ದಿನ ತಡ" },
  remindPartner: { en: "Remind partner", hi: "पार्टनर को याद दिलाएँ", kn: "ಪಾಲುದಾರರಿಗೆ ನೆನಪಿಸಿ" },
  markDone: { en: "Done", hi: "पूरा", kn: "ಮುಗಿದಿದೆ" },
  showAll: { en: "Show all", hi: "सब दिखाएँ", kn: "ಎಲ್ಲವನ್ನೂ ತೋರಿಸಿ" },
  exportTracker: { en: "Export to Excel", hi: "Excel में एक्सपोर्ट", kn: "Excel ಗೆ ರಫ್ತು" },
  exportTrackerHelp: { en: "Partners, every task and the action log, as one Excel file.", hi: "पार्टनर, हर काम और कार्रवाई की सूची, एक Excel फ़ाइल में।", kn: "ಪಾಲುದಾರರು, ಪ್ರತಿ ಕೆಲಸ ಮತ್ತು ಕ್ರಮಗಳ ದಾಖಲೆ, ಒಂದು Excel ಫೈಲ್‌ನಲ್ಲಿ." },
  remindersBell: { en: "Onboarding reminders", hi: "ऑनबोर्डिंग रिमाइंडर", kn: "ಆನ್‌ಬೋರ್ಡಿಂಗ್ ನೆನಪುಗಳು" },

  // Messages
  copy: { en: "Copy", hi: "कॉपी करें", kn: "ನಕಲಿಸಿ" },
  copied: { en: "Copied", hi: "कॉपी हो गया", kn: "ನಕಲಿಸಲಾಗಿದೆ" },
  whatsapp: { en: "WhatsApp", hi: "WhatsApp", kn: "WhatsApp" },
  email: { en: "Email", hi: "ईमेल", kn: "ಇಮೇಲ್" },
});

export type UiKey = keyof typeof UI;

export const STATUS_UI: Record<string, T3> = {
  Approved: { en: "Approved", hi: "स्वीकृत", kn: "ಅನುಮೋದಿತ" },
  Conditional: { en: "Conditional", hi: "शर्तों के साथ", kn: "ಷರತ್ತುಬದ್ಧ" },
  "On hold": { en: "On hold", hi: "रुका हुआ", kn: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ" },
  Waitlisted: { en: "Waitlisted", hi: "प्रतीक्षा सूची", kn: "ಕಾಯುವ ಪಟ್ಟಿ" },
  Declined: { en: "Declined", hi: "अस्वीकृत", kn: "ನಿರಾಕರಿಸಲಾಗಿದೆ" },
};

/** A status name in the interface language (the engine's own value stays English). */
export function useStatusLabel() {
  const lang = useUiLang((s) => s.lang);
  return (s: string) => STATUS_UI[s]?.[lang] ?? s;
}

/** Translate a UI string in the current interface language. */
export function useT() {
  const lang = useUiLang((s) => s.lang);
  return (k: UiKey) => UI[k][lang] || UI[k].en;
}

export function tNow(k: UiKey): string {
  const lang = useUiLang.getState().lang;
  return UI[k][lang] || UI[k].en;
}
