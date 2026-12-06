// server/modules/donor/services/aadhaarOcr.service.ts
//
// Reads an Aadhaar card image (front and/or back) with OCR and pulls out the
// details printed on it: Aadhaar number, name, date of birth, gender and the
// address block. Runs fully on our own server (tesseract.js) — the image is
// processed in memory and never stored or sent to a third party.
//
// Languages: an Aadhaar card is printed in English and a regional language.
//   1. The card is first read with the English model (fast, and the English
//      name / address printed on every card are used as-is).
//   2. If the name or address could not be read in English (blurry English
//      text, or a card that only has the regional language), the card is read
//      again with the regional-language model(s) — chosen from the PIN code,
//      or all supported languages when there is no PIN — and the regional
//      text is transliterated to English letters
//      (e.g. ರಮೇಶ ಕುಮಾರ್ -> "Ramesh Kumar").

import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";
import { createWorker, type Worker } from "tesseract.js";
import {
  indicRatio,
  normaliseDigits,
  transliterateToEnglish,
} from "./indicTransliterate";

const nodeRequire = createRequire(import.meta.url);

export interface AadhaarExtract {
  /** 12-digit number, digits only. null when no number could be read. */
  aadhaarNumber: string | null;
  /** true when the number passes the official Verhoeff checksum. */
  aadhaarVerified: boolean;
  fullName: string | null;
  /** YYYY-MM-DD (only when the full date of birth is printed). */
  dateOfBirth: string | null;
  /** Older cards only print the year. */
  yearOfBirth: string | null;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
  /** Address text as printed on the back of the card (without "C/O ..."). */
  address: string | null;
  pinCode: string | null;
  district: string | null;
  vtc: string | null;
  /** State name as printed on the card. Matched to our state list in the UI. */
  stateName: string | null;
}

// ─── Verhoeff checksum (used by every genuine Aadhaar number) ────────────────

const VD = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VP = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

function verhoeffValid(num: string): boolean {
  let c = 0;
  const digits = num.split("").reverse();
  for (let i = 0; i < digits.length; i++) {
    c = VD[c][VP[i % 8][Number(digits[i])]];
  }
  return c === 0;
}

// ─── OCR engine (one shared worker per language set, jobs run one at a time) ──

const ENGLISH = "eng";
const CACHE_DIR = path.join(os.tmpdir(), "matrata-tesseract");
const MERGED_LANG_DIR = path.join(os.tmpdir(), "matrata-tesseract-langs");

// Every regional language we can read. Used when the PIN code is not readable.
const ALL_REGIONAL_LANGS = [
  "hin",
  "kan",
  "tam",
  "tel",
  "mal",
  "mar",
  "guj",
  "ben",
  "pan",
  "ori",
];

// First two digits of the PIN code -> regional language(s) of that area.
const LANGS_BY_PIN_PREFIX: Record<string, string[]> = {
  "11": ["hin"],
  "12": ["hin"],
  "13": ["hin"],
  "14": ["pan"],
  "15": ["pan"],
  "16": ["pan", "hin"],
  "17": ["hin"],
  "18": ["hin"],
  "19": ["hin"],
  "20": ["hin"], "21": ["hin"], "22": ["hin"], "23": ["hin"], "24": ["hin"],
  "25": ["hin"], "26": ["hin"], "27": ["hin"], "28": ["hin"],
  "30": ["hin"], "31": ["hin"], "32": ["hin"], "33": ["hin"], "34": ["hin"],
  "36": ["guj"], "37": ["guj"], "38": ["guj"], "39": ["guj"],
  "40": ["mar", "hin"], "41": ["mar", "hin"], "42": ["mar", "hin"],
  "43": ["mar", "hin"], "44": ["mar", "hin"],
  "45": ["hin"], "46": ["hin"], "47": ["hin"], "48": ["hin"], "49": ["hin"],
  "50": ["tel"], "51": ["tel"], "52": ["tel"], "53": ["tel"],
  "56": ["kan"], "57": ["kan"], "58": ["kan"], "59": ["kan", "mar"],
  "60": ["tam"], "61": ["tam"], "62": ["tam"], "63": ["tam"], "64": ["tam"],
  "67": ["mal"], "68": ["mal"], "69": ["mal"],
  "70": ["ben"], "71": ["ben"], "72": ["ben"], "73": ["ben"], "74": ["ben"],
  "75": ["ori"], "76": ["ori"], "77": ["ori"],
  "78": ["ben"], "79": ["ben"],
  "80": ["hin"], "81": ["hin"], "82": ["hin"], "83": ["hin"], "84": ["hin"],
  "85": ["hin"],
};

// First two digits of the PIN code -> state / UT name, spelt exactly as in the
// state dropdown of the app. Only the unambiguous areas are listed.
const STATE_BY_PIN_PREFIX: Record<string, string> = {
  "11": "Delhi",
  "12": "Haryana",
  "13": "Haryana",
  "14": "Punjab",
  "15": "Punjab",
  "17": "Himachal Pradesh",
  "18": "Jammu and Kashmir",
  "19": "Jammu and Kashmir",
  "30": "Rajasthan", "31": "Rajasthan", "32": "Rajasthan", "33": "Rajasthan",
  "34": "Rajasthan",
  "36": "Gujarat", "37": "Gujarat", "38": "Gujarat", "39": "Gujarat",
  "40": "Maharashtra", "41": "Maharashtra", "42": "Maharashtra",
  "43": "Maharashtra", "44": "Maharashtra",
  "45": "Madhya Pradesh", "46": "Madhya Pradesh", "47": "Madhya Pradesh",
  "48": "Madhya Pradesh",
  "49": "Chhattisgarh",
  "50": "Telangana",
  "51": "Andhra Pradesh", "52": "Andhra Pradesh", "53": "Andhra Pradesh",
  "56": "Karnataka", "57": "Karnataka", "58": "Karnataka", "59": "Karnataka",
  "60": "Tamil Nadu", "61": "Tamil Nadu", "62": "Tamil Nadu",
  "63": "Tamil Nadu", "64": "Tamil Nadu",
  "67": "Kerala", "68": "Kerala", "69": "Kerala",
  "70": "West Bengal", "71": "West Bengal", "72": "West Bengal",
  "73": "West Bengal", "74": "West Bengal",
  "75": "Odisha", "76": "Odisha", "77": "Odisha",
  "78": "Assam",
  "80": "Bihar", "81": "Bihar", "82": "Bihar", "83": "Jharkhand",
  "84": "Bihar", "85": "Bihar",
};

function stateFromPin(pin: string | null): string | null {
  if (!pin || pin.length !== 6) return null;
  // a few areas that do not follow the two-digit rule
  if (pin.startsWith("160")) return "Chandigarh";
  if (pin.startsWith("403")) return "Goa";
  if (pin.startsWith("396")) return "Dadra and Nagar Haveli and Daman and Diu";
  if (pin.startsWith("194")) return "Ladakh";
  if (pin.startsWith("605")) return "Puducherry";
  if (pin.startsWith("682") && /^6823/.test(pin)) return "Lakshadweep";
  if (pin.startsWith("744")) return "Andaman and Nicobar Islands";
  if (/^(246|248|249|262|263)/.test(pin)) return "Uttarakhand";
  if (/^(505|506|507|508|509)/.test(pin)) return "Telangana";
  if (/^(79[0-9])/.test(pin)) return null; // north-east: several states
  if (pin.startsWith("737")) return "Sikkim";
  if (/^(2[0-8])/.test(pin)) return "Uttar Pradesh";
  return STATE_BY_PIN_PREFIX[pin.slice(0, 2)] ?? null;
}

function langsForPin(pin: string | null): string[] {
  if (!pin) return ALL_REGIONAL_LANGS;
  return LANGS_BY_PIN_PREFIX[pin.slice(0, 2)] ?? ALL_REGIONAL_LANGS;
}

/**
 * Where tesseract should load the language files from. Uses the bundled
 * @tesseract.js-data/<lang> packages when every language is installed (works
 * offline); otherwise returns null and tesseract.js downloads the models from
 * its CDN on first use and caches them.
 */
function resolveLangPath(
  langs: string[],
): { langPath: string; gzip: boolean } | null {
  try {
    const dirs = langs.map((lang) => {
      const pkg = nodeRequire(`@tesseract.js-data/${lang}`) as {
        langPath: string;
        gzip?: boolean;
      };
      return { lang, ...pkg };
    });
    if (dirs.length === 1) {
      return { langPath: dirs[0].langPath, gzip: dirs[0].gzip !== false };
    }
    // Several languages live in separate packages — gather them in one folder.
    fs.mkdirSync(MERGED_LANG_DIR, { recursive: true });
    for (const d of dirs) {
      const file = d.gzip !== false ? `${d.lang}.traineddata.gz` : `${d.lang}.traineddata`;
      const target = path.join(MERGED_LANG_DIR, file);
      if (!fs.existsSync(target)) {
        fs.copyFileSync(path.join(d.langPath, file), target);
      }
    }
    return { langPath: MERGED_LANG_DIR, gzip: dirs[0].gzip !== false };
  } catch {
    return null;
  }
}

const workers = new Map<string, Promise<Worker>>();
let queue: Promise<unknown> = Promise.resolve();

function getWorker(langs: string[]): Promise<Worker> {
  const key = langs.join("+");
  let existing = workers.get(key);
  if (!existing) {
    existing = (async () => {
      const options: Record<string, unknown> = { cachePath: CACHE_DIR };
      const local = resolveLangPath(langs);
      if (local) {
        options.langPath = local.langPath;
        options.gzip = local.gzip;
      }
      return createWorker(langs, 1, options);
    })().catch((err) => {
      workers.delete(key); // let the next request retry
      throw err;
    });
    workers.set(key, existing);
  }
  return existing;
}

async function preprocess(input: Buffer): Promise<Buffer> {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(input, { failOn: "none" })
      .rotate() // honour phone-camera EXIF orientation
      .resize({ width: 2000 }) // OCR works best around this size
      .grayscale()
      .normalize()
      .sharpen()
      .png()
      .toBuffer();
  } catch {
    return input; // sharp missing / unreadable — let tesseract try as-is
  }
}

function recognise(input: Buffer, langs: string[] = [ENGLISH]): Promise<string> {
  const job = queue.then(async () => {
    const worker = await getWorker(langs);
    const image = await preprocess(input);
    const { data } = await worker.recognize(image);
    return normaliseDigits(data.text ?? "");
  });
  queue = job.catch(() => undefined);
  return job;
}

// ─── Text parsing ────────────────────────────────────────────────────────────

const NOISE_WORDS =
  /government|india|aadhaar|aadhar|unique|identification|authority|uidai|enrol|birth|dob|male|female|transgender|\bvid\b|virtual|help|www|\.gov|address|download|issued|signature|digitally|verif|bharat|sarkar|year|of\b.*\bof\b/i;

const CARE_OF_PREFIX = /^\s*(?:c\/o|s\/o|d\/o|w\/o|h\/o)\b[\s:.\-]*[^,]*,\s*/i;

function toLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Share of non-space characters that are plain Latin letters / digits /
 *  common address punctuation. Regional-language lines come out as garbage
 *  symbols with the English model, so this filters them. */
function latinRatio(line: string): number {
  const chars = line.replace(/\s/g, "");
  if (!chars.length) return 0;
  const good = chars.match(/[A-Za-z0-9,./:\-()#&'+]/g)?.length ?? 0;
  return good / chars.length;
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function extractAadhaarNumber(text: string): {
  number: string | null;
  verified: boolean;
} {
  // Ignore the 16-digit Virtual ID line.
  const body = toLines(text)
    .filter((l) => !/\bvid\b|virtual/i.test(l))
    .join("\n");

  const re = /(?<!\d[ \t-]?)(\d{4})[ \t-]?(\d{4})[ \t-]?(\d{4})(?![ \t-]?\d)/g;
  const counts = new Map<string, number>();
  for (const m of body.matchAll(re)) {
    const n = m[1] + m[2] + m[3];
    if (!/^[2-9]/.test(n)) continue; // Aadhaar never starts with 0 or 1
    counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  if (counts.size === 0) return { number: null, verified: false };

  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const valid = ranked.find(([n]) => verhoeffValid(n));
  if (valid) return { number: valid[0], verified: true };
  return { number: ranked[0][0], verified: false };
}

function extractDob(text: string): {
  dob: string | null;
  year: string | null;
} {
  const thisYear = new Date().getFullYear();
  const toIso = (d: string, m: string, y: string): string | null => {
    const day = Number(d);
    const month = Number(m);
    const year = Number(y);
    if (day < 1 || day > 31 || month < 1 || month > 12) return null;
    if (year < 1900 || year > thisYear) return null;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  };

  const labelled = text.match(
    /(?:dob|d\.o\.b|date\s*of\s*birth)\W{0,6}(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4})/i,
  );
  if (labelled) {
    const iso = toIso(labelled[1], labelled[2], labelled[3]);
    if (iso) return { dob: iso, year: labelled[3] };
  }

  // Any date on a line that isn't an issue / download date.
  for (const line of toLines(text)) {
    if (/issued|download|generated|details\s+as\s+on|date\s*:/i.test(line))
      continue;
    const m = line.match(/(\d{2})\s*[/\-.]\s*(\d{2})\s*[/\-.]\s*(\d{4})/);
    if (m) {
      const iso = toIso(m[1], m[2], m[3]);
      if (iso) return { dob: iso, year: m[3] };
    }
  }

  const yearOnly = text.match(/year\s*of\s*birth\W{0,6}(\d{4})/i);
  if (yearOnly) return { dob: null, year: yearOnly[1] };
  return { dob: null, year: null };
}

function extractGender(text: string): AadhaarExtract["gender"] {
  if (/\bfemale\b/i.test(text)) return "FEMALE";
  if (/\bmale\b/i.test(text)) return "MALE";
  if (/transgender/i.test(text)) return "OTHER";
  return null;
}

function cleanNameCandidate(line: string): string | null {
  if (latinRatio(line) < 0.75) return null; // regional-language line
  if (NOISE_WORDS.test(line)) return null;
  const cleaned = line
    .replace(/[^A-Za-z .]/g, " ")
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ").filter((w) => w.length > 0);
  if (words.length === 0) return null;
  // Drop stray 1-letter OCR junk at the start ("l Ramesh Kumar" -> "Ramesh Kumar")
  while (words.length > 1 && words[0].length === 1) words.shift();
  const result = words.join(" ");
  if (result.replace(/ /g, "").length < 3) return null;
  return titleCase(result);
}

function extractName(text: string): string | null {
  const lines = toLines(text);

  // The English name sits just above the "DOB / Year of Birth" line.
  const anchor = lines.findIndex((l) =>
    /dob|d\.o\.b|date\s*of\s*birth|year\s*of\s*birth|\d{2}\s*[/\-.]\s*\d{2}\s*[/\-.]\s*\d{4}/i.test(
      l,
    ),
  );
  if (anchor > 0) {
    for (let i = anchor - 1; i >= Math.max(0, anchor - 6); i--) {
      const name = cleanNameCandidate(lines[i]);
      if (name) return name;
    }
  }

  // Fallback — the line just above the gender line.
  const g = lines.findIndex((l) => /\b(male|female|transgender)\b/i.test(l));
  if (g > 0) {
    for (let i = g - 1; i >= Math.max(0, g - 4); i--) {
      const name = cleanNameCandidate(lines[i]);
      if (name) return name;
    }
  }
  return null;
}

type AddressParts = {
  address: string | null;
  pinCode: string | null;
  district: string | null;
  vtc: string | null;
  stateName: string | null;
};

const EMPTY_ADDRESS: AddressParts = {
  address: null,
  pinCode: null,
  district: null,
  vtc: null,
  stateName: null,
};

/** Turns the collected address lines into the address / PIN / district ... */
function buildAddressParts(collected: string[]): AddressParts {
  if (collected.length === 0) return EMPTY_ADDRESS;

  let address = collected
    .join(", ")
    .replace(/,\s*,/g, ",")
    .replace(/\s+,/g, ",")
    .replace(/,\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  address = address.replace(CARE_OF_PREFIX, "").trim();

  const pins = [...address.matchAll(/(?<!\d)([1-9]\d{2})\s?(\d{3})(?!\d)/g)];
  const pinCode = pins.length
    ? pins[pins.length - 1][1] + pins[pins.length - 1][2]
    : null;

  const grab = (label: RegExp): string | null => {
    const m = address.match(label);
    return m ? m[1].replace(/\s+/g, " ").trim() || null : null;
  };

  return {
    address: address || null,
    pinCode,
    district: grab(/district\s*[:\-]?\s*([A-Za-z ]+?)\s*(?:,|state\b|$)/i),
    vtc: grab(/vtc\s*[:\-]?\s*([A-Za-z ]+?)\s*(?:,|po\b|$)/i),
    // if the card does not print the state, work it out from the PIN code
    stateName:
      grab(/state\s*[:\-]?\s*([A-Za-z &]+?)\s*(?:[-,]|\d|$)/i) ??
      stateFromPin(pinCode),
  };
}

function extractAddressParts(text: string): AddressParts {
  const lines = toLines(text);
  const start = lines.findIndex((l) => /\baddress\b/i.test(l));
  if (start === -1) return EMPTY_ADDRESS;

  const collected: string[] = [];
  const first = lines[start].replace(/^.*?\baddress\b\s*[:;\-]?\s*/i, "").trim();
  if (first) collected.push(first);

  for (let i = start + 1; i < lines.length && collected.length < 8; i++) {
    const l = lines[i];
    if (/\b\d{4}\s?\d{4}\s?\d{4}\b/.test(l)) break; // number at the bottom
    if (/help@|www\.|uidai|\bvid\b|unique identification/i.test(l)) break;
    if (latinRatio(l) < 0.6) continue; // regional-language copy of the address
    collected.push(l);
  }
  return buildAddressParts(collected);
}

// ─── Regional-language fallback ──────────────────────────────────────────────

const DOB_LINE =
  /dob|d\.o\.b|date\s*of\s*birth|year\s*of\s*birth|\d{2}\s*[/\-.]\s*\d{2}\s*[/\-.]\s*\d{4}/i;

// "Address" printed in each regional language (the label of the address block).
const ADDRESS_LABEL =
  /\baddress\b|पता|ਪਤਾ|સરનામું|ઠેકાણું|ঠিকানা|ଠିକଣା|முகவரி|చిరునామా|ವಿಳಾಸ|വിലാസം/i;

/** Keeps only the Indian-script letters and spaces of a line. */
function indicOnly(line: string): string {
  return line
    .replace(/[^\u0900-\u0d7f\u200c\u200d\s]/g, " ")
    .replace(/[\u0964\u0965]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The name printed in the regional language, converted to English letters. */
function extractRegionalName(text: string): string | null {
  const lines = toLines(text);
  let anchor = lines.findIndex((l) => DOB_LINE.test(l));
  if (anchor === -1) {
    anchor = lines.findIndex((l) => /\b(male|female|transgender)\b/i.test(l));
  }
  if (anchor <= 0) return null;

  for (let i = anchor - 1; i >= Math.max(0, anchor - 6); i--) {
    const line = lines[i];
    if (/\d/.test(line)) continue;
    if (indicRatio(line) < 0.5) continue;
    const name = transliterateToEnglish(indicOnly(line), { titleCase: true });
    if (name.replace(/ /g, "").length >= 3) return name;
  }
  return null;
}

/** The address printed in the regional language, converted to English. */
function extractRegionalAddress(text: string): AddressParts {
  const lines = toLines(text);
  const start = lines.findIndex((l) => ADDRESS_LABEL.test(l));
  if (start === -1) return EMPTY_ADDRESS;

  const collected: string[] = [];
  const pushLine = (rawLine: string) => {
    // "C/O Suresh," in a regional script (सी/ओ सुरेश,  ಎಸ್/ಒ ಸುರೇಶ,) — drop it
    // together with the care-of name, like the English "C/O ...," prefix.
    const raw = rawLine
      .replace(
        /^[\u0900-\u0d7f]{1,8}\s*[/\\]\s*[\u0900-\u0d7f]{1,4}\.?[\s:\-]*[^,]*,\s*/,
        "",
      )
      .trim();
    if (!raw) return;
    const line = indicRatio(raw) >= 0.4
      ? transliterateToEnglish(raw, { titleCase: true })
      : raw;
    if (line && !collected.some((c) => c.toLowerCase() === line.toLowerCase())) {
      collected.push(line);
    }
  };

  // text on the label line itself, after the colon
  const afterLabel = lines[start].split(/[:：]/).slice(1).join(" ").trim();
  if (afterLabel) pushLine(afterLabel);

  for (let i = start + 1; i < lines.length && collected.length < 10; i++) {
    const l = lines[i];
    if (/\b\d{4}\s?\d{4}\s?\d{4}\b/.test(l)) break;
    if (/help@|www\.|uidai|\bvid\b|\b1947\b|\b1800\b/i.test(l)) break;
    if (indicRatio(l) < 0.4 && latinRatio(l) < 0.6) continue; // OCR junk
    pushLine(l);
  }
  return buildAddressParts(collected);
}

export function parseAadhaarText(text: string): AadhaarExtract {
  const num = extractAadhaarNumber(text);
  const dob = extractDob(text);
  const addr = extractAddressParts(text);
  return {
    aadhaarNumber: num.number,
    aadhaarVerified: num.verified,
    fullName: extractName(text),
    dateOfBirth: dob.dob,
    yearOfBirth: dob.year,
    gender: extractGender(text),
    ...addr,
  };
}

/** Looks for a 6-digit PIN code anywhere in the text. */
function findPin(text: string): string | null {
  const pins = [...text.matchAll(/(?<!\d)([1-9]\d{5})(?!\d)/g)].map((m) => m[1]);
  return pins.length ? pins[pins.length - 1] : null;
}

/**
 * Reads up to two images (front / back) and merges everything found.
 */
export async function extractAadhaarFromImages(
  images: Buffer[],
): Promise<AadhaarExtract> {
  // 1) English pass — the English name / address printed on every card.
  const englishTexts: string[] = [];
  for (const img of images) {
    englishTexts.push(await recognise(img, [ENGLISH]));
  }
  const englishText = englishTexts.join("\n\n");
  const result = parseAadhaarText(englishText);

  // 2) Regional pass — only when the English reading missed something that
  // is printed on the card (or the card has nothing readable in English).
  const looksLikeFront =
    result.dateOfBirth !== null ||
    result.yearOfBirth !== null ||
    result.gender !== null;
  const looksLikeBack =
    /address|\bc\/o\b|\bs\/o\b|\bd\/o\b|\bw\/o\b|\bvtc\b|district/i.test(
      englishText,
    ) || findPin(englishText) !== null;
  const addressTooShort = (result.address ?? "").length < 15;

  const needName = result.fullName === null && (looksLikeFront || !looksLikeBack);
  const needAddress = addressTooShort && (looksLikeBack || !looksLikeFront);

  if (needName || needAddress) {
    try {
      const langs = [ENGLISH, ...langsForPin(findPin(englishText))];
      const regionalTexts: string[] = [];
      for (const img of images) {
        regionalTexts.push(await recognise(img, langs));
      }
      const regionalText = regionalTexts.join("\n\n");
      const regional = parseAadhaarText(regionalText);

      if (result.fullName === null) {
        result.fullName = regional.fullName ?? extractRegionalName(regionalText);
      }
      if (addressTooShort) {
        const addr = extractRegionalAddress(regionalText);
        if (addr.address && addr.address.length > (result.address ?? "").length) {
          result.address = addr.address;
          result.pinCode = addr.pinCode ?? result.pinCode;
          result.district = addr.district ?? result.district;
          result.vtc = addr.vtc ?? result.vtc;
          result.stateName = addr.stateName ?? result.stateName;
        }
      }
      // the regional pass can also read things the English one missed
      result.aadhaarNumber ??= regional.aadhaarNumber;
      if (!result.aadhaarVerified) {
        result.aadhaarVerified = regional.aadhaarVerified;
        if (regional.aadhaarVerified) result.aadhaarNumber = regional.aadhaarNumber;
      }
      result.dateOfBirth ??= regional.dateOfBirth;
      result.yearOfBirth ??= regional.yearOfBirth;
      result.gender ??= regional.gender;
    } catch (err) {
      // language models unavailable (e.g. offline) — keep the English result
      console.error("[aadhaarOcr] regional-language pass failed:", err);
    }
  }

  if (!result.stateName) result.stateName = stateFromPin(result.pinCode);
  return result;
}