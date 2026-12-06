// server/modules/donor/services/indicTransliterate.ts
//
// Turns text written in an Indian script (Devanagari, Kannada, Tamil, Telugu,
// Malayalam, Gujarati, Bengali / Assamese, Gurmukhi, Odia) into plain English
// letters, the way names are normally spelt on English documents:
//
//     रमेश कुमार  ->  Ramesh Kumar
//     ರಮೇಶ ಕುಮಾರ್ ->  Ramesh Kumar
//     சுரேஷ்      ->  Suresh
//
// It is a best-effort phonetic conversion — the Aadhaar number, date of birth
// and the English line printed on the card are always preferred; this is the
// fallback for cards whose English text could not be read.

import sanscript from "@indic-transliteration/sanscript";

export type IndicScript =
  | "devanagari"
  | "kannada"
  | "tamil"
  | "telugu"
  | "malayalam"
  | "gujarati"
  | "bengali"
  | "gurmukhi"
  | "oriya";

// Unicode block of every supported script (also used to detect the script).
const SCRIPT_RANGES: { script: IndicScript; from: number; to: number }[] = [
  { script: "devanagari", from: 0x0900, to: 0x097f },
  { script: "bengali", from: 0x0980, to: 0x09ff }, // Bengali + Assamese
  { script: "gurmukhi", from: 0x0a00, to: 0x0a7f },
  { script: "gujarati", from: 0x0a80, to: 0x0aff },
  { script: "oriya", from: 0x0b00, to: 0x0b7f },
  { script: "tamil", from: 0x0b80, to: 0x0bff },
  { script: "telugu", from: 0x0c00, to: 0x0c7f },
  { script: "kannada", from: 0x0c80, to: 0x0cff },
  { script: "malayalam", from: 0x0d00, to: 0x0d7f },
];

// Languages of the north (Indo-Aryan) drop the inherent "a" at the end of a
// word (रमेश = "Ramesh"); the Dravidian ones pronounce it (ರಮೇಶ = "Ramesha").
const DROP_FINAL_A: Record<IndicScript, boolean> = {
  devanagari: true,
  bengali: true,
  gurmukhi: true,
  gujarati: true,
  oriya: true,
  tamil: false,
  telugu: false,
  kannada: false,
  malayalam: false,
};

/** Counts the characters of each Indian script in the text. */
export function countScripts(text: string): Record<IndicScript, number> {
  const counts = Object.fromEntries(
    SCRIPT_RANGES.map((r) => [r.script, 0]),
  ) as Record<IndicScript, number>;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    const hit = SCRIPT_RANGES.find((r) => cp >= r.from && cp <= r.to);
    if (hit) counts[hit.script] += 1;
  }
  return counts;
}

/** Total number of Indian-script characters in the text. */
export function indicCharCount(text: string): number {
  return Object.values(countScripts(text)).reduce((a, b) => a + b, 0);
}

/** The script that makes up most of the text, or null for plain English. */
export function dominantScript(text: string): IndicScript | null {
  const counts = countScripts(text);
  let best: IndicScript | null = null;
  let bestCount = 0;
  for (const [script, n] of Object.entries(counts) as [IndicScript, number][]) {
    if (n > bestCount) {
      best = script;
      bestCount = n;
    }
  }
  return bestCount > 0 ? best : null;
}

/** Share of non-space characters that belong to an Indian script. */
export function indicRatio(line: string): number {
  const chars = [...line.replace(/\s/g, "")];
  if (!chars.length) return 0;
  return indicCharCount(line) / chars.length;
}

// Western digits for the Indian-script digits (०१२३ ೦೧೨೩ ௦௧௨௩ ...).
export function normaliseDigits(text: string): string {
  return text.replace(/[\u0966-\u096f\u09e6-\u09ef\u0a66-\u0a6f\u0ae6-\u0aef\u0b66-\u0b6f\u0be6-\u0bef\u0c66-\u0c6f\u0ce6-\u0cef\u0d66-\u0d6f]/g, (d) => {
    const cp = d.codePointAt(0) ?? 0;
    return String((cp - 0x0966) % 16);
  });
}

// Letters / signs the transliteration library leaves untouched.
function preClean(text: string, script: IndicScript): string {
  let t = text
    // zero-width joiners / non-joiners and danda marks
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "")
    .replace(/[\u0964\u0965]/g, " ");

  if (script === "tamil") {
    t = t
      .replace(/\u0ba9/g, "\u0ba8") // ன -> ந
      .replace(/\u0bb1/g, "\u0bb0") // ற -> ர
      .replace(/\u0b9a/g, "\u0bb8"); // ச -> ஸ  (Suresh, not Churesh)
  }
  if (script === "malayalam") {
    // chillu letters -> consonant + virama
    t = t
      .replace(/\u0d7a/g, "\u0d23\u0d4d") // ൺ
      .replace(/\u0d7b/g, "\u0d28\u0d4d") // ൻ
      .replace(/\u0d7c/g, "\u0d30\u0d4d") // ർ
      .replace(/\u0d7d/g, "\u0d32\u0d4d") // ൽ
      .replace(/\u0d7e/g, "\u0d33\u0d4d") // ൾ
      .replace(/\u0d7f/g, "\u0d15\u0d4d"); // ൿ
  }
  return t;
}

// ITRANS -> everyday English spelling.
function itransToEnglish(itrans: string, dropFinalA: boolean): string {
  let t = itrans;

  // Drop the inherent final "a" of north-Indian words (ramesha -> ramesh).
  // Done on the ITRANS text, where a long "A" (sItA -> Sita) is still
  // different from the inherent "a". Words ending in a consonant cluster
  // keep it (Krishna, Chandra, Surya).
  if (dropFinalA) {
    t = t
      .split(/\s+/)
      .map((w) => {
        if (!/[^aeiouAEIOU]a$/.test(w)) return w;
        const stem = w.slice(0, -1);
        if (/[^aeiouAEIOU\s][rylvNn]$/.test(stem)) return w; // cluster
        return stem;
      })
      .join(" ");
  }

  // multi-letter sequences first
  t = t
    .replace(/kSh/g, "ksh")
    .replace(/j~n/g, "gy")
    .replace(/GY/g, "gy")
    .replace(/RRi/g, "ri")
    .replace(/RRI/g, "ri")
    .replace(/LLi/g, "li")
    .replace(/~N/g, "n")
    .replace(/~n/g, "n")
    .replace(/\.N/g, "n")
    .replace(/\.n/g, "n")
    .replace(/\.m/g, "m")
    .replace(/\.h/g, "")
    .replace(/\.a/g, "")
    .replace(/Sh/g, "sh")
    .replace(/sh/g, "sh")
    .replace(/Th/g, "th")
    .replace(/Dh/g, "dh")
    .replace(/chh/g, "chh")
    .replace(/ch/g, "ch");

  // single capital letters carry the retroflex / long-vowel distinction
  const singles: Record<string, string> = {
    A: "a",
    I: "i",
    U: "u",
    T: "t",
    D: "d",
    N: "n",
    S: "sh",
    L: "l",
    R: "r",
    M: "n", // anusvara
    H: "h", // visarga
    "è": "e",
    "ò": "o",
    "é": "e",
    "ê": "e",
    "ô": "o",
    "ṛ": "r",
    "ḷ": "l",
    "ṁ": "n",
    "ṅ": "n",
    "ñ": "n",
    "ṇ": "n",
  };
  t = t.replace(/[A-Z\u00c0-\u024f\u1e00-\u1eff]/g, (c) => singles[c] ?? c.toLowerCase());
  t = t.replace(/[èòéêôṛḷṁṅñṇ]/g, (c) => singles[c] ?? c);

  // anusvara before p / b / m is an "m" (Sampath, not Sanpath)
  t = t.replace(/n(?=[pb])/g, (m, offset: number, whole: string) =>
    /[aeiou]n(?=[pb])/.test(whole.slice(Math.max(0, offset - 1), offset + 2)) ? "m" : m,
  );

  // drop anything that is still not a plain letter / space
  t = t.replace(/[^a-z\s]/g, "");

  const words = t.split(/\s+/).filter(Boolean).map((w) => {
    const word = w;
    // The inherent "a" of the Dravidian languages is kept, but a doubled
    // vowel produced by the long-vowel mapping is collapsed.
    return word.replace(/(.)\1{2,}/g, "$1$1");
  });

  return words.join(" ");
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|\s)([a-z])/g, (_m, sp: string, c: string) => sp + c.toUpperCase());
}

/**
 * Transliterates Indian-script text to English letters. Parts that are
 * already English (digits, punctuation, Latin words) are kept as they are.
 */
export function transliterateToEnglish(
  text: string,
  opts: { titleCase?: boolean; script?: IndicScript } = {},
): string {
  const input = normaliseDigits(text);
  const script = opts.script ?? dominantScript(input);
  if (!script) return opts.titleCase ? titleCase(input) : input;

  // Split into runs so Latin words / digits / punctuation survive untouched.
  const parts = input.split(
    /([\u0900-\u0d7f\u200b-\u200d]+(?:\s+[\u0900-\u0d7f\u200b-\u200d]+)*)/,
  );
  const scheme = script === "tamil" ? "tamil_extended" : script;

  const out = parts
    .map((part) => {
      if (!part) return "";
      if (indicCharCount(part) === 0) return part;
      const partScript = dominantScript(part) ?? script;
      const partScheme = partScript === "tamil" ? "tamil_extended" : partScript;
      const itrans = sanscript.t(
        preClean(part, partScript),
        partScript === script ? scheme : partScheme,
        "itrans",
      );
      return itransToEnglish(itrans, DROP_FINAL_A[partScript]);
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();

  return opts.titleCase ? titleCase(out) : out;
}