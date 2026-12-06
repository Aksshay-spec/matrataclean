// src/lib/aadhaarPrefill.ts
//
// Turns the details read from an Aadhaar card into the values the Add Donor
// form uses. The state / city dropdowns only accept names from our own list,
// so the free text printed on the card is matched against that list here.
import { INDIA_STATES, INDIA_STATES_CITIES } from "@/data/indiaStatesCities";
import type { AadhaarExtract } from "@/services/aadhaarService";

export type AadhaarPrefill = {
  aadhaarNumber: string;
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD or ""
  address: string;
  state: string; // a value from INDIA_STATES or ""
  city: string; // a value from INDIA_STATES_CITIES[state] or ""
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Older / alternate spellings printed on Aadhaar cards.
const STATE_ALIASES: Record<string, string> = {
  orissa: "Odisha",
  uttaranchal: "Uttarakhand",
  pondicherry: "Puducherry",
  "nct of delhi": "Delhi",
  "delhi nct": "Delhi",
  "new delhi": "Delhi",
  "andaman and nicobar": "Andaman and Nicobar Islands",
  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
  "jammu and kashmir": "Jammu and Kashmir",
};

const containsWord = (haystack: string, needle: string) =>
  needle.length > 0 && ` ${haystack} `.includes(` ${needle} `);

function matchState(extract: AadhaarExtract): string {
  const printed = extract.stateName ? norm(extract.stateName) : "";
  const addressText = extract.address ? norm(extract.address) : "";

  const byName = (text: string): string => {
    if (!text) return "";
    const exact = INDIA_STATES.find((s) => norm(s) === text);
    if (exact) return exact;
    if (STATE_ALIASES[text]) return STATE_ALIASES[text];
    // longest names first so "Arunachal Pradesh" is not read as "Pradesh"
    const sorted = [...INDIA_STATES].sort((a, b) => b.length - a.length);
    const inside = sorted.find((s) => containsWord(text, norm(s)));
    if (inside) return inside;
    const alias = Object.keys(STATE_ALIASES).find((a) => containsWord(text, a));
    return alias ? STATE_ALIASES[alias] : "";
  };

  return byName(printed) || byName(addressText);
}

function matchCity(extract: AadhaarExtract, state: string): string {
  if (!state) return "";
  const cities = INDIA_STATES_CITIES[state] ?? [];
  if (cities.length === 0) return "";

  const exact = (value: string | null) => {
    if (!value) return "";
    const n = norm(value);
    return cities.find((c) => norm(c) === n) ?? "";
  };

  // 1) village/town/city (VTC), 2) district, 3) any known city in the address
  const direct = exact(extract.vtc) || exact(extract.district);
  if (direct) return direct;

  const addressText = extract.address ? norm(extract.address) : "";
  const sorted = [...cities].sort((a, b) => b.length - a.length);
  return sorted.find((c) => containsWord(addressText, norm(c))) ?? "";
}

export function buildAadhaarPrefill(extract: AadhaarExtract): AadhaarPrefill {
  const state = matchState(extract);
  return {
    aadhaarNumber: extract.aadhaarNumber ?? "",
    fullName: extract.fullName ?? "",
    dateOfBirth: extract.dateOfBirth ?? "",
    address: extract.address ?? "",
    state,
    city: matchCity(extract, state),
  };
}