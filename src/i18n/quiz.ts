// Training checks (SPEC §16.11): five true/false statements per module, in English, Kannada and Hindi.
// Deterministic question bank; a module is passed with 4 or more correct.
import type { Lang } from "./templates";

type Q = { answer: boolean; text: Record<Lang, string> };
const q = (answer: boolean, en: string, kn: string, hi: string): Q => ({ answer, text: { en, kn, hi } });

export const PASS_MARK = 4;
export const TRUE_FALSE: Record<Lang, [string, string]> = { en: ["True", "False"], kn: ["ಸರಿ", "ತಪ್ಪು"], hi: ["सही", "ग़लत"] };

export const QUIZ: Record<string, Q[]> = {
  brand: [
    q(true, "Every product in the store follows the brand's price list.", "ಅಂಗಡಿಯ ಪ್ರತಿಯೊಂದು ಉತ್ಪನ್ನವೂ ಬ್ರ್ಯಾಂಡ್‌ನ ಬೆಲೆ ಪಟ್ಟಿಯನ್ನು ಅನುಸರಿಸಬೇಕು.", "स्टोर का हर उत्पाद ब्रांड की मूल्य सूची के अनुसार बिकना चाहिए।"),
    q(false, "A franchise partner may sell other brands' products from the same counter.", "ಫ್ರಾಂಚೈಸಿ ಪಾಲುದಾರರು ಅದೇ ಕೌಂಟರ್‌ನಲ್ಲಿ ಬೇರೆ ಬ್ರ್ಯಾಂಡ್‌ಗಳ ಉತ್ಪನ್ನಗಳನ್ನು ಮಾರಬಹುದು.", "फ्रैंचाइज़ी पार्टनर उसी काउंटर से दूसरे ब्रांड के उत्पाद बेच सकता है।"),
    q(true, "Store displays follow the brand's layout guide.", "ಅಂಗಡಿಯ ಪ್ರದರ್ಶನಗಳು ಬ್ರ್ಯಾಂಡ್‌ನ ವಿನ್ಯಾಸ ಮಾರ್ಗದರ್ಶಿಯನ್ನು ಅನುಸರಿಸಬೇಕು.", "स्टोर का डिस्प्ले ब्रांड की लेआउट गाइड के अनुसार होना चाहिए।"),
    q(true, "Customers are told about the brand's warranty and return policy.", "ಗ್ರಾಹಕರಿಗೆ ಬ್ರ್ಯಾಂಡ್‌ನ ವಾರಂಟಿ ಮತ್ತು ಹಿಂತಿರುಗಿಸುವ ನೀತಿಯ ಬಗ್ಗೆ ತಿಳಿಸಬೇಕು.", "ग्राहकों को ब्रांड की वारंटी और वापसी नीति के बारे में बताना चाहिए।"),
    q(false, "The brand logo can be changed to suit local taste.", "ಸ್ಥಳೀಯ ಇಷ್ಟಕ್ಕೆ ತಕ್ಕಂತೆ ಬ್ರ್ಯಾಂಡ್ ಲೋಗೋವನ್ನು ಬದಲಾಯಿಸಬಹುದು.", "स्थानीय पसंद के हिसाब से ब्रांड का लोगो बदला जा सकता है।"),
  ],
  operations: [
    q(true, "The opening checklist is completed before the first customer walks in.", "ಮೊದಲ ಗ್ರಾಹಕ ಬರುವ ಮೊದಲೇ ಅಂಗಡಿ ತೆರೆಯುವ ಪರಿಶೀಲನಾ ಪಟ್ಟಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಬೇಕು.", "पहले ग्राहक के आने से पहले स्टोर खोलने की चेकलिस्ट पूरी होनी चाहिए।"),
    q(true, "The store floor and displays are cleaned every day.", "ಅಂಗಡಿಯ ನೆಲ ಮತ್ತು ಪ್ರದರ್ಶನವನ್ನು ಪ್ರತಿದಿನ ಸ್ವಚ್ಛಗೊಳಿಸಬೇಕು.", "स्टोर का फ़र्श और डिस्प्ले हर दिन साफ़ होना चाहिए।"),
    q(false, "Stock counts are only needed once a year.", "ದಾಸ್ತಾನು ಎಣಿಕೆ ವರ್ಷಕ್ಕೆ ಒಮ್ಮೆ ಮಾತ್ರ ಸಾಕು.", "स्टॉक की गिनती साल में एक बार ही काफ़ी है।"),
    q(true, "Damaged stock is recorded and kept apart from sellable stock.", "ಹಾಳಾದ ದಾಸ್ತಾನನ್ನು ದಾಖಲಿಸಿ, ಮಾರಾಟದ ದಾಸ್ತಾನಿನಿಂದ ಬೇರೆ ಇಡಬೇಕು.", "ख़राब स्टॉक दर्ज करके बिकने वाले स्टॉक से अलग रखा जाता है।"),
    q(false, "The store can close early without telling the brand.", "ಬ್ರ್ಯಾಂಡ್‌ಗೆ ತಿಳಿಸದೆ ಅಂಗಡಿಯನ್ನು ಬೇಗ ಮುಚ್ಚಬಹುದು.", "ब्रांड को बताए बिना स्टोर जल्दी बंद किया जा सकता है।"),
  ],
  billing: [
    q(true, "Every sale is billed through the POS.", "ಪ್ರತಿಯೊಂದು ಮಾರಾಟಕ್ಕೂ POS ಮೂಲಕ ಬಿಲ್ ಮಾಡಬೇಕು.", "हर बिक्री का बिल POS से बनना चाहिए।"),
    q(false, "A handwritten bill is fine when the store is busy.", "ಅಂಗಡಿಯಲ್ಲಿ ಜನ ಹೆಚ್ಚಿದ್ದಾಗ ಕೈಬರಹದ ಬಿಲ್ ಸಾಕು.", "स्टोर में भीड़ हो तो हाथ से लिखा बिल ठीक है।"),
    q(true, "Stock levels update automatically when a sale is billed.", "ಮಾರಾಟಕ್ಕೆ ಬಿಲ್ ಮಾಡಿದಾಗ ದಾಸ್ತಾನು ತಾನಾಗಿಯೇ ನವೀಕರಣಗೊಳ್ಳುತ್ತದೆ.", "बिक्री का बिल बनते ही स्टॉक अपने आप अपडेट हो जाता है।"),
    q(true, "Reorders are placed before an item runs out.", "ಯಾವುದೇ ವಸ್ತು ಮುಗಿಯುವ ಮೊದಲೇ ಮರು ಆರ್ಡರ್ ಮಾಡಬೇಕು.", "कोई सामान ख़त्म होने से पहले ही दोबारा ऑर्डर किया जाता है।"),
    q(false, "Returns don't need to be entered in the POS.", "ಹಿಂತಿರುಗಿಸಿದ ವಸ್ತುಗಳನ್ನು POS ನಲ್ಲಿ ದಾಖಲಿಸುವ ಅಗತ್ಯವಿಲ್ಲ.", "वापस किए गए सामान को POS में दर्ज करने की ज़रूरत नहीं है।"),
  ],
  customer: [
    q(true, "Greet every customer within a minute of them walking in.", "ಅಂಗಡಿಗೆ ಬಂದ ಒಂದು ನಿಮಿಷದೊಳಗೆ ಪ್ರತಿಯೊಬ್ಬ ಗ್ರಾಹಕರನ್ನು ಸ್ವಾಗತಿಸಬೇಕು.", "स्टोर में आने के एक मिनट के अंदर हर ग्राहक का स्वागत करें।"),
    q(true, "Ask what the customer needs before suggesting products.", "ಉತ್ಪನ್ನ ಸೂಚಿಸುವ ಮೊದಲು ಗ್ರಾಹಕರಿಗೆ ಏನು ಬೇಕು ಎಂದು ಕೇಳಬೇಕು.", "उत्पाद सुझाने से पहले ग्राहक से पूछें कि उन्हें क्या चाहिए।"),
    q(false, "If a customer complains, it's best to argue the point.", "ಗ್ರಾಹಕರು ದೂರು ನೀಡಿದರೆ ಅವರೊಂದಿಗೆ ವಾದಿಸುವುದು ಒಳ್ಳೆಯದು.", "ग्राहक शिकायत करे तो उससे बहस करना सबसे अच्छा है।"),
    q(true, "A customer's phone number is collected only with their consent.", "ಗ್ರಾಹಕರ ಫೋನ್ ಸಂಖ್ಯೆಯನ್ನು ಅವರ ಒಪ್ಪಿಗೆಯಿದ್ದರೆ ಮಾತ್ರ ಪಡೆಯಬೇಕು.", "ग्राहक का फ़ोन नंबर उनकी सहमति से ही लिया जाता है।"),
    q(false, "Customers should be pushed to buy the most expensive item.", "ಗ್ರಾಹಕರು ಅತ್ಯಂತ ದುಬಾರಿ ವಸ್ತುವನ್ನೇ ಕೊಳ್ಳುವಂತೆ ಒತ್ತಾಯಿಸಬೇಕು.", "ग्राहक पर सबसे महँगा सामान ख़रीदने का दबाव डालना चाहिए।"),
  ],
  marketing: [
    q(true, "Opening-week offers are agreed with the brand first.", "ಉದ್ಘಾಟನಾ ವಾರದ ಕೊಡುಗೆಗಳನ್ನು ಮೊದಲು ಬ್ರ್ಯಾಂಡ್‌ನೊಂದಿಗೆ ಒಪ್ಪಿಕೊಳ್ಳಬೇಕು.", "उद्घाटन सप्ताह के ऑफ़र पहले ब्रांड से तय किए जाते हैं।"),
    q(true, "Local schools, offices and housing societies are good places to spread the word.", "ಸ್ಥಳೀಯ ಶಾಲೆಗಳು, ಕಚೇರಿಗಳು ಮತ್ತು ವಸತಿ ಸಂಕೀರ್ಣಗಳು ಪ್ರಚಾರಕ್ಕೆ ಒಳ್ಳೆಯ ಸ್ಥಳಗಳು.", "स्थानीय स्कूल, दफ़्तर और हाउसिंग सोसाइटी प्रचार के लिए अच्छी जगहें हैं।"),
    q(false, "The brand logo can be printed on any flyer without approval.", "ಅನುಮತಿ ಇಲ್ಲದೆ ಯಾವುದೇ ಕರಪತ್ರದಲ್ಲಿ ಬ್ರ್ಯಾಂಡ್ ಲೋಗೋ ಮುದ್ರಿಸಬಹುದು.", "बिना अनुमति किसी भी पर्चे पर ब्रांड का लोगो छापा जा सकता है।"),
    q(true, "WhatsApp messages go only to customers who agreed to receive them.", "ಒಪ್ಪಿಗೆ ನೀಡಿದ ಗ್ರಾಹಕರಿಗೆ ಮಾತ್ರ WhatsApp ಸಂದೇಶ ಕಳುಹಿಸಬೇಕು.", "WhatsApp संदेश सिर्फ़ उन ग्राहकों को भेजे जाते हैं जिन्होंने सहमति दी हो।"),
    q(true, "Repeat customers are the cheapest customers to win.", "ಮರಳಿ ಬರುವ ಗ್ರಾಹಕರನ್ನು ಗಳಿಸುವುದು ಅತ್ಯಂತ ಕಡಿಮೆ ಖರ್ಚಿನದು.", "दोबारा आने वाले ग्राहकों को जीतना सबसे कम ख़र्चीला है।"),
  ],
  staff: [
    q(true, "Every staff member gets a written appointment letter.", "ಪ್ರತಿಯೊಬ್ಬ ಸಿಬ್ಬಂದಿಗೆ ಲಿಖಿತ ನೇಮಕಾತಿ ಪತ್ರ ನೀಡಬೇಕು.", "हर कर्मचारी को लिखित नियुक्ति पत्र दिया जाता है।"),
    q(false, "Staff can start work before completing store training.", "ಅಂಗಡಿ ತರಬೇತಿ ಮುಗಿಯುವ ಮೊದಲೇ ಸಿಬ್ಬಂದಿ ಕೆಲಸ ಆರಂಭಿಸಬಹುದು.", "कर्मचारी स्टोर का प्रशिक्षण पूरा होने से पहले काम शुरू कर सकते हैं।"),
    q(true, "The shop licence and GST registration are displayed or kept ready.", "ಅಂಗಡಿ ಪರವಾನಗಿ ಮತ್ತು GST ನೋಂದಣಿಯನ್ನು ಪ್ರದರ್ಶಿಸಬೇಕು ಅಥವಾ ಸಿದ್ಧವಾಗಿಡಬೇಕು.", "दुकान का लाइसेंस और GST पंजीकरण लगा हुआ या तैयार रखा जाना चाहिए।"),
    q(true, "Shift timings are shared with staff in advance.", "ಪಾಳಿಯ ಸಮಯವನ್ನು ಸಿಬ್ಬಂದಿಗೆ ಮುಂಚಿತವಾಗಿ ತಿಳಿಸಬೇಕು.", "शिफ़्ट का समय कर्मचारियों को पहले से बताया जाता है।"),
    q(false, "Minimum wage rules don't apply to small shops.", "ಕನಿಷ್ಠ ವೇತನ ನಿಯಮಗಳು ಸಣ್ಣ ಅಂಗಡಿಗಳಿಗೆ ಅನ್ವಯಿಸುವುದಿಲ್ಲ.", "न्यूनतम वेतन के नियम छोटी दुकानों पर लागू नहीं होते।"),
  ],
  money: [
    q(true, "Cash in the drawer is counted and matched with sales at the end of each day.", "ಪ್ರತಿದಿನದ ಕೊನೆಯಲ್ಲಿ ಡ್ರಾಯರ್‌ನ ನಗದನ್ನು ಎಣಿಸಿ ಮಾರಾಟದೊಂದಿಗೆ ಹೊಂದಿಸಬೇಕು.", "हर दिन के अंत में दराज़ की नकदी गिनकर बिक्री से मिलाई जाती है।"),
    q(true, "Bank deposits are made on a fixed schedule.", "ಬ್ಯಾಂಕ್ ಠೇವಣಿಗಳನ್ನು ನಿಗದಿತ ವೇಳಾಪಟ್ಟಿಯಂತೆ ಮಾಡಬೇಕು.", "बैंक में पैसा तय समय-सारणी पर जमा किया जाता है।"),
    q(false, "Personal and store expenses can be paid from the same cash drawer.", "ವೈಯಕ್ತಿಕ ಮತ್ತು ಅಂಗಡಿಯ ಖರ್ಚುಗಳನ್ನು ಒಂದೇ ನಗದು ಡ್ರಾಯರ್‌ನಿಂದ ಪಾವತಿಸಬಹುದು.", "निजी और स्टोर के ख़र्च एक ही नकदी दराज़ से चुकाए जा सकते हैं।"),
    q(true, "Margin is sales minus the cost of the goods sold.", "ಲಾಭಾಂಶ ಎಂದರೆ ಮಾರಾಟದಿಂದ ಮಾರಿದ ವಸ್ತುಗಳ ವೆಚ್ಚವನ್ನು ಕಳೆದದ್ದು.", "मार्जिन यानी बिक्री में से बेचे गए सामान की लागत घटाना।"),
    q(true, "Tracking monthly profit shows how fast the investment is being earned back.", "ಮಾಸಿಕ ಲಾಭವನ್ನು ಗಮನಿಸುವುದರಿಂದ ಹೂಡಿಕೆ ಎಷ್ಟು ಬೇಗ ಮರಳುತ್ತಿದೆ ಎಂದು ತಿಳಿಯುತ್ತದೆ.", "हर महीने का मुनाफ़ा देखने से पता चलता है कि निवेश कितनी जल्दी वापस आ रहा है।"),
  ],
  drill: [
    q(true, "The opening-day drill is done with the whole team before launch.", "ಉದ್ಘಾಟನೆಗೆ ಮುನ್ನ ಇಡೀ ತಂಡದೊಂದಿಗೆ ಉದ್ಘಾಟನಾ ದಿನದ ಅಭ್ಯಾಸ ಮಾಡಬೇಕು.", "लॉन्च से पहले पूरी टीम के साथ उद्घाटन दिवस का अभ्यास किया जाता है।"),
    q(true, "Every staff member knows their role on opening day.", "ಉದ್ಘಾಟನಾ ದಿನ ಪ್ರತಿಯೊಬ್ಬ ಸಿಬ್ಬಂದಿಗೂ ತಮ್ಮ ಪಾತ್ರ ಗೊತ್ತಿರಬೇಕು.", "उद्घाटन के दिन हर कर्मचारी को अपनी भूमिका पता होनी चाहिए।"),
    q(false, "The POS can be tested for the first time on opening day.", "POS ಅನ್ನು ಉದ್ಘಾಟನಾ ದಿನವೇ ಮೊದಲ ಬಾರಿಗೆ ಪರೀಕ್ಷಿಸಬಹುದು.", "POS को पहली बार उद्घाटन के दिन ही जाँचा जा सकता है।"),
    q(true, "There is a plan for handling a large crowd at the opening.", "ಉದ್ಘಾಟನೆಯ ದಿನ ಹೆಚ್ಚು ಜನ ಬಂದರೆ ನಿರ್ವಹಿಸಲು ಯೋಜನೆ ಇರಬೇಕು.", "उद्घाटन पर ज़्यादा भीड़ आने पर संभालने की योजना होनी चाहिए।"),
    q(true, "Emergency exits and the first-aid kit are checked before opening.", "ಉದ್ಘಾಟನೆಗೆ ಮುನ್ನ ತುರ್ತು ನಿರ್ಗಮನ ಮಾರ್ಗ ಮತ್ತು ಪ್ರಥಮ ಚಿಕಿತ್ಸಾ ಪೆಟ್ಟಿಗೆಯನ್ನು ಪರಿಶೀಲಿಸಬೇಕು.", "उद्घाटन से पहले आपातकालीन निकास और प्राथमिक चिकित्सा किट जाँची जाती है।"),
  ],
  retail_fundamentals: [
    q(true, "Footfall is the number of people who walk into the store.", "ಅಂಗಡಿಗೆ ಬರುವ ಜನರ ಸಂಖ್ಯೆಯನ್ನು 'ಫುಟ್‌ಫಾಲ್' ಎನ್ನುತ್ತಾರೆ.", "स्टोर में आने वाले लोगों की संख्या को 'फ़ुटफ़ॉल' कहते हैं।"),
    q(true, "Best-selling items should be easy to see and reach.", "ಹೆಚ್ಚು ಮಾರಾಟವಾಗುವ ವಸ್ತುಗಳು ಸುಲಭವಾಗಿ ಕಾಣುವಂತೆ ಮತ್ತು ಕೈಗೆಟುಕುವಂತೆ ಇರಬೇಕು.", "सबसे ज़्यादा बिकने वाला सामान आसानी से दिखे और हाथ में आए।"),
    q(false, "Slow-moving stock should be ordered in larger quantities.", "ನಿಧಾನವಾಗಿ ಮಾರಾಟವಾಗುವ ವಸ್ತುಗಳನ್ನು ಹೆಚ್ಚು ಪ್ರಮಾಣದಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಬೇಕು.", "धीमे बिकने वाले सामान को ज़्यादा मात्रा में ऑर्डर करना चाहिए।"),
    q(true, "A clean, well-lit store sells more.", "ಸ್ವಚ್ಛ ಮತ್ತು ಚೆನ್ನಾಗಿ ಬೆಳಕಿರುವ ಅಂಗಡಿಯಲ್ಲಿ ಮಾರಾಟ ಹೆಚ್ಚು.", "साफ़ और अच्छी रोशनी वाला स्टोर ज़्यादा बेचता है।"),
    q(false, "Staff can change prices without the owner's approval.", "ಮಾಲೀಕರ ಒಪ್ಪಿಗೆಯಿಲ್ಲದೆ ಸಿಬ್ಬಂದಿ ಬೆಲೆಗಳನ್ನು ಬದಲಾಯಿಸಬಹುದು.", "कर्मचारी मालिक की मंज़ूरी के बिना क़ीमतें बदल सकते हैं।"),
  ],
  mall: [
    q(true, "The store follows the mall's opening and closing times.", "ಅಂಗಡಿ ಮಾಲ್‌ನ ತೆರೆಯುವ ಮತ್ತು ಮುಚ್ಚುವ ಸಮಯವನ್ನು ಅನುಸರಿಸಬೇಕು.", "स्टोर मॉल के खुलने और बंद होने के समय का पालन करता है।"),
    q(true, "Mall maintenance charges are part of the monthly costs.", "ಮಾಲ್ ನಿರ್ವಹಣಾ ಶುಲ್ಕ ಮಾಸಿಕ ಖರ್ಚಿನ ಭಾಗ.", "मॉल का रखरखाव शुल्क महीने के ख़र्च का हिस्सा है।"),
    q(false, "Store signage can go up without the mall's approval.", "ಮಾಲ್‌ನ ಅನುಮತಿ ಇಲ್ಲದೆ ಅಂಗಡಿಯ ಫಲಕ ಹಾಕಬಹುದು.", "मॉल की अनुमति के बिना स्टोर का साइनबोर्ड लगाया जा सकता है।"),
    q(true, "Joint promotions with the mall can bring in more customers.", "ಮಾಲ್‌ನೊಂದಿಗೆ ಜಂಟಿ ಪ್ರಚಾರಗಳು ಹೆಚ್ಚು ಗ್ರಾಹಕರನ್ನು ತರಬಹುದು.", "मॉल के साथ मिलकर प्रचार करने से ज़्यादा ग्राहक आ सकते हैं।"),
    q(true, "Deliveries follow the mall's loading-dock rules.", "ಸರಕು ವಿತರಣೆಗಳು ಮಾಲ್‌ನ ಲೋಡಿಂಗ್ ನಿಯಮಗಳನ್ನು ಅನುಸರಿಸಬೇಕು.", "माल की डिलीवरी मॉल के लोडिंग नियमों के अनुसार होती है।"),
  ],
};

export const QUIZ_TEXT: Record<string, Record<Lang, string>> = {
  check: { en: "Check (5 questions)", kn: "ಪರೀಕ್ಷೆ (5 ಪ್ರಶ್ನೆಗಳು)", hi: "जाँच (5 सवाल)" },
  submit: { en: "Check answers", kn: "ಉತ್ತರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ", hi: "जवाब जाँचें" },
  passed: { en: "Passed", kn: "ಉತ್ತೀರ್ಣ", hi: "पास" },
  retry: { en: "Try again", kn: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ", hi: "फिर से कोशिश करें" },
  score: { en: "correct", kn: "ಸರಿ ಉತ್ತರಗಳು", hi: "सही जवाब" },
};

export function scoreQuiz(module: string, answers: (boolean | null)[]): number {
  return (QUIZ[module] ?? []).reduce((n, qq, i) => n + (answers[i] === qq.answer ? 1 : 0), 0);
}
