// Finding applicants by name in a message, in any script or spelling: "Suresh Gowda", "suresh gouda",
// "सुरेश गौड़ा" (Hindi voice input) or "ಸುರೇಶ್ ಗೌಡ" (Kannada). Names are compared by sound, not by letters.
import type { EngineResult } from "./types";

const DEVA: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ii", उ: "u", ऊ: "uu", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऋ: "ri",
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h", ळ: "l",
};
const DEVA_MATRA: Record<string, string> = { "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri", "ॉ": "o", "ॅ": "e" };
const KANN: Record<string, string> = {
  ಅ: "a", ಆ: "aa", ಇ: "i", ಈ: "ii", ಉ: "u", ಊ: "uu", ಎ: "e", ಏ: "e", ಐ: "ai", ಒ: "o", ಓ: "o", ಔ: "au", ಋ: "ri",
  ಕ: "k", ಖ: "kh", ಗ: "g", ಘ: "gh", ಙ: "n", ಚ: "ch", ಛ: "chh", ಜ: "j", ಝ: "jh", ಞ: "n", ಟ: "t", ಠ: "th", ಡ: "d", ಢ: "dh", ಣ: "n",
  ತ: "t", ಥ: "th", ದ: "d", ಧ: "dh", ನ: "n", ಪ: "p", ಫ: "ph", ಬ: "b", ಭ: "bh", ಮ: "m", ಯ: "y", ರ: "r", ಱ: "r", ಲ: "l", ವ: "v", ಶ: "sh", ಷ: "sh", ಸ: "s", ಹ: "h", ಳ: "l",
};
const KANN_MATRA: Record<string, string> = { "ಾ": "aa", "ಿ": "i", "ೀ": "ii", "ು": "u", "ೂ": "uu", "ೃ": "ri", "ೆ": "e", "ೇ": "e", "ೈ": "ai", "ೊ": "o", "ೋ": "o", "ೌ": "au" };
const VIRAMA = new Set(["्", "್"]);
const NASAL = new Set(["ं", "ँ", "ಂ"]);
const NUKTA = "़";

const isConsonant = (ch: string) => (ch in DEVA && !/^[aeiou]/.test(DEVA[ch])) || (ch in KANN && !/^[aeiou]/.test(KANN[ch]));

/** Devanagari and Kannada letters written out in Latin letters (roughly, for matching only). */
export function transliterate(s: string): string {
  let out = "";
  const chars = [...s];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === NUKTA) continue;
    const base = DEVA[ch] ?? KANN[ch];
    if (base !== undefined) {
      out += ch === "ड" && chars[i + 1] === NUKTA ? "d" : base;
      if (isConsonant(ch)) {
        let j = i + 1;
        if (chars[j] === NUKTA) j++;
        const next = chars[j];
        const matra = DEVA_MATRA[next] ?? KANN_MATRA[next];
        if (matra) {
          out += matra;
          i = j;
        } else if (VIRAMA.has(next)) {
          i = j;
        } else out += "a";
      }
      continue;
    }
    if (DEVA_MATRA[ch] || KANN_MATRA[ch]) out += DEVA_MATRA[ch] ?? KANN_MATRA[ch];
    else if (NASAL.has(ch)) out += "n";
    else if (VIRAMA.has(ch) || ch === "ः") continue;
    else out += ch;
  }
  return out;
}

/** A sound key: spelling variants of one name map to the same key ("Gowda", "Gouda", "गौड़ा" → "god"). */
export function soundKey(word: string): string {
  let w = transliterate(word).toLowerCase().replace(/[^a-z]/g, "");
  w = w
    .replace(/(ow|ou|au|aw)/g, "o")
    .replace(/(ai|ay|ei|ey)/g, "e")
    .replace(/(ee|ii|ie|y)/g, "i")
    .replace(/(oo|uu)/g, "u")
    .replace(/aa/g, "a")
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/q/g, "k")
    .replace(/c(?!h)/g, "k")
    .replace(/([kgcjtdpbs])h/g, "$1")
    .replace(/(.)\1+/g, "$1")
    .replace(/ao$/, "av");
  if (w.length > 3) w = w.replace(/[ae]$/, "");
  return w;
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

const close = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && editDistance(a, b) <= (Math.max(a.length, b.length) >= 7 ? 2 : 1));

export interface NameMatch {
  appId: string;
  name: string;
  /** The words of the message that matched, so they can be swapped for the ID. */
  span: string;
  full: boolean;
}

/**
 * Applicants named in a message. A full-name match wins; a first name alone counts only if it is distinctive
 * (5+ letters) and nobody else in the file shares it, so everyday words never match by accident.
 */
export function findNamedApplicants(text: string, result: EngineResult): NameMatch[] {
  const words = text.split(/[\s,.;:!?()"“”'’]+/).filter(Boolean);
  const keys = words.map(soundKey);
  const people = result.appOrder
    .map((id) => ({ id, name: result.applications[id]?.name ?? "" }))
    .filter((p) => p.name.trim().length > 1)
    .map((p) => ({ ...p, toks: p.name.split(/\s+/).filter((t) => t.replace(/\./g, "").length > 1).map(soundKey).filter(Boolean) }));
  const out: NameMatch[] = [];
  for (const p of people) {
    if (!p.toks.length) continue;
    for (let i = 0; i + p.toks.length <= keys.length; i++) {
      if (p.toks.every((t, k) => close(t, keys[i + k]))) {
        out.push({ appId: p.id, name: p.name, span: words.slice(i, i + p.toks.length).join(" "), full: true });
        break;
      }
    }
  }
  if (out.length) return out;
  // First name only, when distinctive.
  for (const p of people) {
    const first = p.toks[0];
    if (!first || first.length < 5) continue;
    const sharers = people.filter((q) => q.toks[0] && close(q.toks[0], first));
    const i = keys.findIndex((k) => close(k, first));
    if (i >= 0 && sharers.length === 1) out.push({ appId: p.id, name: p.name, span: words[i], full: false });
  }
  return out;
}

/** Hindi and Kannada digits as 0–9, so "APP-००७" or spoken numbers in those scripts still match. */
export function normaliseDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0xce6));
}
