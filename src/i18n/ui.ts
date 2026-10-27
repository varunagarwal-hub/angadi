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
  pill: {
    en: "For the Karnataka expansion team",
    hi: "कर्नाटक विस्तार टीम के लिए",
    kn: "ಕರ್ನಾಟಕ ವಿಸ್ತರಣಾ ತಂಡಕ್ಕಾಗಿ",
  },
  heroA: {
    en: "One pin code, one store.",
    hi: "एक पिन कोड, एक स्टोर।",
    kn: "ಒಂದು ಪಿನ್ ಕೋಡ್, ಒಂದು ಅಂಗಡಿ.",
  },
  heroB: {
    en: "Every decision, with its reason.",
    hi: "हर फ़ैसला, उसके कारण के साथ।",
    kn: "ಪ್ರತಿ ನಿರ್ಧಾರ, ಅದರ ಕಾರಣದೊಂದಿಗೆ.",
  },
  bentoTitle: {
    en: "What happens to the sheet",
    hi: "शीट के साथ क्या होता है",
    kn: "ಶೀಟ್‌ಗೆ ಏನಾಗುತ್ತದೆ",
  },
  b1: {
    en: "Read the way it was filled in",
    hi: "जैसे भरी गई, वैसे पढ़ी गई",
    kn: "ತುಂಬಿದಂತೆಯೇ ಓದಲಾಗುತ್ತದೆ",
  },
  b1Body: {
    en: "₹8,00,000, 10L and \"twelve lakh\" all become numbers. Blank cells and contradictions are named, never guessed.",
    hi: "₹8,00,000, 10L और \"बारह लाख\" सब संख्या बन जाते हैं। ख़ाली खाने और विरोधाभास बताए जाते हैं, अंदाज़ा नहीं लगाया जाता।",
    kn: "₹8,00,000, 10L ಮತ್ತು \"ಹನ್ನೆರಡು ಲಕ್ಷ\" ಎಲ್ಲವೂ ಸಂಖ್ಯೆಗಳಾಗುತ್ತವೆ. ಖಾಲಿ ಕೋಶಗಳು ಮತ್ತು ವಿರೋಧಾಭಾಸಗಳನ್ನು ಹೆಸರಿಸಲಾಗುತ್ತದೆ, ಊಹಿಸುವುದಿಲ್ಲ.",
  },
  b2: {
    en: "Same sheet, same decision",
    hi: "वही शीट, वही फ़ैसला",
    kn: "ಅದೇ ಶೀಟ್, ಅದೇ ನಿರ್ಧಾರ",
  },
  b2Body: {
    en: "Written rules decide, not a model. Every point on the score has a line saying where it came from.",
    hi: "लिखे हुए नियम तय करते हैं, कोई मॉडल नहीं। स्कोर के हर अंक के साथ लिखा है कि वह कहाँ से आया।",
    kn: "ಬರೆದ ನಿಯಮಗಳು ನಿರ್ಧರಿಸುತ್ತವೆ, ಮಾದರಿಯಲ್ಲ. ಅಂಕದ ಪ್ರತಿ ಪಾಯಿಂಟ್ ಎಲ್ಲಿಂದ ಬಂತು ಎಂದು ಬರೆದಿದೆ.",
  },
  b3: {
    en: "No pin is ever given twice",
    hi: "कोई पिन दो बार नहीं दिया जाता",
    kn: "ಯಾವ ಪಿನ್ ಕೂಡ ಎರಡು ಬಾರಿ ಕೊಡುವುದಿಲ್ಲ",
  },
  b3Body: {
    en: "Existing stores, open slots and partners confirmed last week are all respected, upload after upload.",
    hi: "मौजूदा स्टोर, खुले स्लॉट और पिछले हफ़्ते पक्के हुए पार्टनर, हर अपलोड में सबका ध्यान रहता है।",
    kn: "ಈಗಿರುವ ಅಂಗಡಿಗಳು, ಖಾಲಿ ಸ್ಥಾನಗಳು ಮತ್ತು ಕಳೆದ ವಾರ ದೃಢೀಕರಿಸಿದ ಪಾಲುದಾರರು, ಪ್ರತಿ ಅಪ್‌ಲೋಡ್‌ನಲ್ಲೂ ಗೌರವಿಸಲ್ಪಡುತ್ತಾರೆ.",
  },
  b4: {
    en: "Followed until the shutter goes up",
    hi: "शटर उठने तक साथ",
    kn: "ಶಟರ್ ಏರುವವರೆಗೂ ಜೊತೆ",
  },
  b4Body: {
    en: "Confirm a partner and the desk tracks KYC, fit-out, training and opening day, with the partner ticking their own checklist.",
    hi: "पार्टनर पक्का करें, और डेस्क KYC, फिट-आउट, प्रशिक्षण और उद्घाटन का दिन ट्रैक करता है; पार्टनर अपनी चेकलिस्ट खुद टिक करते हैं।",
    kn: "ಪಾಲುದಾರರನ್ನು ದೃಢೀಕರಿಸಿ, ಡೆಸ್ಕ್ KYC, ಒಳಾಂಗಣ ಕೆಲಸ, ತರಬೇತಿ ಮತ್ತು ಉದ್ಘಾಟನಾ ದಿನವನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡುತ್ತದೆ; ಪಾಲುದಾರರು ತಮ್ಮ ಪಟ್ಟಿಯನ್ನು ತಾವೇ ಗುರುತಿಸುತ್ತಾರೆ.",
  },
  deskPill: { en: "partners in onboarding", hi: "पार्टनर ऑनबोर्डिंग में", kn: "ಪಾಲುದಾರರು ಆನ್‌ಬೋರ್ಡಿಂಗ್‌ನಲ್ಲಿ" },
  overdueShort: { en: "overdue", hi: "देर से", kn: "ತಡವಾಗಿದೆ" },
  heroTitle: {
    en: "Turn franchise applications into decided, ready-to-open stores.",
    hi: "फ्रैंचाइज़ी आवेदनों को तय, खुलने के लिए तैयार स्टोर में बदलें।",
    kn: "ಫ್ರಾಂಚೈಸಿ ಅರ್ಜಿಗಳನ್ನು ನಿರ್ಧಾರಗೊಂಡ, ತೆರೆಯಲು ಸಿದ್ಧ ಅಂಗಡಿಗಳಾಗಿ ಬದಲಿಸಿ.",
  },
  heroBody: {
    en: "Drop in this week's applications sheet as it is. The desk checks each applicant against the brand's rules, places stores across Bengaluru, Mysuru, Mangaluru and beyond, and writes down why. Your team spends its time talking to partners, not reading rows.",
    hi: "इस हफ़्ते की आवेदन शीट जैसी है वैसी डालें। डेस्क हर आवेदक को ब्रांड के नियमों पर जाँचता है, बेंगलुरु, मैसूरु, मंगलुरु और आगे स्टोर तय करता है, और हर फ़ैसले का कारण लिखता है। आपकी टीम का समय पार्टनरों से बात करने में जाए, पंक्तियाँ पढ़ने में नहीं।",
    kn: "ಈ ವಾರದ ಅರ್ಜಿ ಶೀಟ್ ಅನ್ನು ಇದ್ದಂತೆಯೇ ಹಾಕಿ. ಡೆಸ್ಕ್ ಪ್ರತಿ ಅರ್ಜಿದಾರರನ್ನು ಬ್ರ್ಯಾಂಡ್ ನಿಯಮಗಳ ಮೇಲೆ ಪರಿಶೀಲಿಸಿ, ಬೆಂಗಳೂರು, ಮೈಸೂರು, ಮಂಗಳೂರು ಮತ್ತು ಇತರೆಡೆ ಅಂಗಡಿಗಳನ್ನು ಇರಿಸಿ, ಕಾರಣವನ್ನು ಬರೆಯುತ್ತದೆ. ನಿಮ್ಮ ತಂಡದ ಸಮಯ ಪಾಲುದಾರರೊಂದಿಗೆ ಮಾತನಾಡಲು, ಸಾಲುಗಳನ್ನು ಓದಲು ಅಲ್ಲ.",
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
  rulesTitle: {
    en: "Three rules the desk never bends",
    hi: "तीन नियम जिन्हें डेस्क कभी नहीं मोड़ता",
    kn: "ಡೆಸ್ಕ್ ಎಂದಿಗೂ ಬಗ್ಗಿಸದ ಮೂರು ನಿಯಮಗಳು",
  },
  rule1: { en: "One store per pin code", hi: "एक पिन कोड में एक ही स्टोर", kn: "ಒಂದು ಪಿನ್ ಕೋಡ್‌ಗೆ ಒಂದೇ ಅಂಗಡಿ" },
  rule1Body: { en: "Two new stores never share a pin.", hi: "दो नए स्टोर कभी एक पिन में नहीं।", kn: "ಎರಡು ಹೊಸ ಅಂಗಡಿಗಳು ಒಂದೇ ಪಿನ್‌ನಲ್ಲಿ ಎಂದಿಗೂ ಇಲ್ಲ." },
  rule2: { en: "No store on an existing store's pin", hi: "मौजूदा स्टोर के पिन पर कोई नया स्टोर नहीं", kn: "ಈಗಿರುವ ಅಂಗಡಿಯ ಪಿನ್‌ನಲ್ಲಿ ಹೊಸ ಅಂಗಡಿ ಇಲ್ಲ" },
  rule2Body: { en: "Pins with one of our stores are blocked.", hi: "जिन पिन में हमारा स्टोर है, वे बंद हैं।", kn: "ನಮ್ಮ ಅಂಗಡಿ ಇರುವ ಪಿನ್‌ಗಳು ಮುಚ್ಚಲಾಗಿದೆ." },
  rule3: { en: "Never more stores than open slots", hi: "खुले स्लॉट से ज़्यादा स्टोर कभी नहीं", kn: "ಖಾಲಿ ಸ್ಥಾನಗಳಿಗಿಂತ ಹೆಚ್ಚು ಅಂಗಡಿಗಳು ಎಂದಿಗೂ ಇಲ್ಲ" },
  rule3Body: { en: "Each territory's slot count is a hard cap.", hi: "हर क्षेत्र की स्लॉट संख्या पक्की सीमा है।", kn: "ಪ್ರತಿ ಪ್ರದೇಶದ ಸ್ಥಾನಗಳ ಸಂಖ್ಯೆ ಕಟ್ಟುನಿಟ್ಟಿನ ಮಿತಿ." },
  rulesNote: {
    en: "Decisions come from written rules, so the same sheet always gives the same answer. AI only reads free-text notes and drafts messages. Switch it off and the desk still decides everything.",
    hi: "फ़ैसले लिखे हुए नियमों से होते हैं, इसलिए एक ही शीट हमेशा एक ही नतीजा देती है। AI सिर्फ़ लिखे नोट पढ़ता है और संदेश का मसौदा बनाता है। उसे बंद कर दें, तब भी डेस्क सब तय करता है।",
    kn: "ನಿರ್ಧಾರಗಳು ಬರೆದ ನಿಯಮಗಳಿಂದ ಬರುತ್ತವೆ, ಹಾಗಾಗಿ ಒಂದೇ ಶೀಟ್ ಯಾವಾಗಲೂ ಒಂದೇ ಉತ್ತರ ಕೊಡುತ್ತದೆ. AI ಬರಹದ ಟಿಪ್ಪಣಿಗಳನ್ನು ಓದಿ ಸಂದೇಶಗಳ ಕರಡು ಮಾಡುತ್ತದೆ ಮಾತ್ರ. ಅದನ್ನು ಆಫ್ ಮಾಡಿದರೂ ಡೆಸ್ಕ್ ಎಲ್ಲವನ್ನೂ ನಿರ್ಧರಿಸುತ್ತದೆ.",
  },
  statDecided: {
    en: "applications decided in under a second",
    hi: "आवेदन एक सेकंड से कम में तय",
    kn: "ಅರ್ಜಿಗಳು ಒಂದು ಸೆಕೆಂಡಿನೊಳಗೆ ನಿರ್ಧಾರ",
  },
  statRules: {
    en: "pins ever given to two stores",
    hi: "पिन जो कभी दो स्टोर को दिए गए",
    kn: "ಎರಡು ಅಂಗಡಿಗಳಿಗೆ ಕೊಟ್ಟ ಪಿನ್‌ಗಳು",
  },
  statLangs: {
    en: "languages partners hear from us in",
    hi: "भाषाएँ जिनमें पार्टनर से बात होती है",
    kn: "ಪಾಲುದಾರರೊಂದಿಗೆ ಮಾತನಾಡುವ ಭಾಷೆಗಳು",
  },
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
  acquisition: { en: "Acquisition", hi: "पार्टनर जोड़ना", kn: "ಪಾಲುದಾರ ಸೇರ್ಪಡೆ" },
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
  economics: { en: "Economics", hi: "लागत व कमाई", kn: "ವೆಚ್ಚ ಮತ್ತು ಗಳಿಕೆ" },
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
    en: "Written from fixed templates, so it always matches the decision. Send email uses a formal version (subject, greeting and signature). Nothing goes out until you press send.",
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
  whatsapp: { en: "Send on WhatsApp", hi: "WhatsApp पर भेजें", kn: "WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ" },
  email: { en: "Send email", hi: "ईमेल भेजें", kn: "ಇಮೇಲ್ ಕಳುಹಿಸಿ" },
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
