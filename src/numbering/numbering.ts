// Numbering Engine — converts between numeral systems and (optionally)
// spells numbers to words. Auto-detects input numeral system.

import type { FormattedNumberModel, NumberSystem, NumberToWordsLang } from "../core/types";

const WESTERN_DIGITS = "0123456789";
const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩"; // e.g. Egypt, Mashriq
const EASTERN_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹"; // Persian/Farsi
const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";
const HINDI_DIGITS = "०१२३४५६७८९";
const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";

interface NumeralSystem {
  code: Exclude<NumberSystem, "auto">;
  name: string;
  isRTL: boolean;
  digits: string;
}

export const NUMERAL_SYSTEMS: NumeralSystem[] = [
  { code: "western", name: "Western (0-9)", isRTL: false, digits: WESTERN_DIGITS },
  { code: "arabic-indic", name: "Arabic-Indic (٠-٩)", isRTL: true, digits: ARABIC_INDIC_DIGITS },
  { code: "eastern-arabic", name: "Eastern Arabic (۰-۹)", isRTL: true, digits: EASTERN_ARABIC_DIGITS },
  { code: "persian", name: "Persian (۰-۹)", isRTL: true, digits: EASTERN_ARABIC_DIGITS },
  { code: "hindi", name: "Hindi (०-९)", isRTL: false, digits: HINDI_DIGITS },
  { code: "bengali", name: "Bengali (০-৯)", isRTL: false, digits: BENGALI_DIGITS },
  { code: "thai", name: "Thai (๐-๙)", isRTL: false, digits: THAI_DIGITS },
];

function systemDigits(code: Exclude<NumberSystem, "auto">): string {
  return NUMERAL_SYSTEMS.find((s) => s.code === code)?.digits ?? WESTERN_DIGITS;
}

// Detect the numeral system of a string.
export function detectNumeralSystem(text: string): Exclude<NumberSystem, "auto"> {
  for (const sys of NUMERAL_SYSTEMS) {
    if (sys.digits.split("").some((d) => text.includes(d))) {
      return sys.code;
    }
  }
  return "western";
}

// Convert any digit back to Latin 0-9.
export function toWesternDigits(text: string): string {
  let out = text;
  for (const sys of NUMERAL_SYSTEMS) {
    for (let i = 0; i < 10; i++) {
      out = out.split(sys.digits[i]).join(WESTERN_DIGITS[i]);
    }
  }
  return out;
}

// Convert western digits to a specific numeral system.
export function fromWesternDigits(
  text: string,
  code: Exclude<NumberSystem, "auto">
): string {
  const digits = systemDigits(code);
  return text.replace(/[0-9]/g, (d) => digits[Number(d)] ?? d);
}

export function convertNumber(
  text: string,
  target: NumberSystem,
  detectFromText: string = text
): FormattedNumberModel {
  let resolvedTarget: Exclude<NumberSystem, "auto"> = target === "auto" ? "western" : target;
  if (target === "auto") {
    resolvedTarget = detectNumeralSystem(detectFromText);
  }
  const western = toWesternDigits(text);
  const formatted = fromWesternDigits(western, resolvedTarget);
  const sys = NUMERAL_SYSTEMS.find((s) => s.code === resolvedTarget);
  return {
    original: text,
    western,
    formatted,
    system: resolvedTarget,
    isRTL: sys?.isRTL ?? false,
  };
}

// Convert a string's digits without touching non-digit characters.
export function convertDigitsInString(
  text: string,
  target: NumberSystem,
  detectFrom: string = text
): string {
  if (target === "auto") {
    // when auto, keep numbers in their detected system.
    return convertNumber(text, "auto", detectFrom).formatted;
  }
  // Find all maximal runs of digits (in any system) and convert each.
  return text.replace(/[\u0660-\u0669\u06F0-\u06F9\u09E6-\u09EF\u0966-\u096F\u0E50-\u0E590-9]+/g, (run) => {
    return convertNumber(run, target, run).formatted;
  });
}

// --- Number to words (basic) ---------------------------------------------------

const WORDS: Record<"en" | "ar" | "fr", string[]> = {
  en: ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"],
  ar: ["صفر","واحد","اثنان","ثلاثة","أربعة","خمسة","ستة","سبعة","ثمانية","تسعة","عشرة","أحد عشر","اثنا عشر","ثلاثة عشر","أربعة عشر","خمسة عشر","ستة عشر","سبعة عشر","ثمانية عشر","تسعة عشر"],
  fr: ["zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf"],
};

const TENS: Record<"en" | "ar" | "fr", string[]> = {
  en: ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"],
  ar: ["","","عشرون","ثلاثون","أربعون","خمسون","ستون","سبعون","ثمانون","تسعون"],
  fr: ["","","vingt","trente","quarante","cinquante","soixante","soixante-dix","quatre-vingt","quatre-vingt-dix"],
};

export function numberToWords(value: number, lang: NumberToWordsLang): string {
  if (lang === "disabled") return String(value);
  if (lang === "zh") return String(value); // chinese out of scope for MVP
  const w = WORDS[lang];
  const t = TENS[lang];
  if (value < 0) return "minus " + numberToWords(-value, lang);
  if (value < 20) return w[value] ?? String(value);
  if (value < 100) {
    const hi = Math.floor(value / 10);
    const lo = value % 10;
    if (lo === 0) return t[hi];
    if (lang === "fr") return t[hi] + "-" + w[lo];
    if (lang === "ar") return w[lo] + " و" + t[hi];
    return t[hi] + "-" + w[lo];
  }
  if (value < 1000) {
    const hi = Math.floor(value / 100);
    const rest = value % 100;
    const hiWord =
      lang === "en" ? (hi === 1 ? (rest === 0 ? "one hundred" : "one hundred and") : w[hi] + " hundred") :
      lang === "fr" ? (hi === 1 ? "cent" : w[hi] + " cent") :
      (hi === 1 ? "مئة" : w[hi] + " مئة");
    if (rest === 0) return hiWord;
    return hiWord + (lang === "ar" ? " و" : " ") + numberToWords(rest, lang);
  }
  // beyond 1000: simplified — keep numeric
  return String(value);
}

export function spellDigits(
  text: string,
  lang: NumberToWordsLang
): string {
  if (lang === "disabled") return text;
  // Replace standalone integer-like tokens with their spelled form.
  return text.replace(/\d+/g, (m) => {
    const n = parseInt(m, 10);
    if (Number.isNaN(n)) return m;
    return numberToWords(n, lang);
  });
}
