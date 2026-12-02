// Birds from the eBird/Clements taxonomy (bundled, so no network): names, codes and
// field-guide order exactly as eBird and Merlin use them. Server-side only (the file is ~1 MB).
import data from "./ebird-taxonomy.json";
import { familyPositions } from "./families";
import type { EbirdOrder } from "./taxonomy";

export type Bird = {
  code: string; // eBird species code, e.g. "grbher3" (ebird.org/species/grbher3)
  commonName: string;
  scientificName: string;
  position: number; // place in the checklist
  taxonOrder: string; // e.g. "Pelecaniformes"
  family: string; // e.g. "Ardeidae"
  bandingCode: string | null; // e.g. "GBHE" (North American birds only)
};

type Row = [string, string, string, number, string, string, string];

const birds: Bird[] = (data.species as unknown as Row[]).map(([code, commonName, scientificName, position, taxonOrder, family, banding]) => ({
  code, commonName, scientificName, position, taxonOrder, family, bandingCode: banding || null,
}));
const byCode = new Map(birds.map((b) => [b.code, b]));

/** Checklist positions by scientific name and family, for birds that weren't picked from eBird. */
export const ebirdOrder: EbirdOrder = {
  species: Object.fromEntries(birds.map((b) => [b.scientificName, b.position])),
  families: familyPositions,
};

export const birdByCode = (code: string) => byCode.get(code) ?? null;

const bySci = new Map(birds.map((b) => [b.scientificName.toLowerCase(), b]));
export const birdByScientificName = (name: string) => bySci.get(name.trim().toLowerCase()) ?? null;

/** What a species gets from eBird: its names, classification and checklist place. */
export const ebirdFields = (b: Bird) => ({
  commonName: b.commonName,
  scientificName: b.scientificName,
  group: "BIRDS" as const,
  taxonOrder: b.taxonOrder,
  family: b.family,
  ebirdOrder: b.position,
  ebirdCode: b.code,
});

/** Lowercase, no accents or punctuation: "Anna's Hummingbird" → "annas hummingbird". */
const normalize = (s: string) =>
  s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

const index = birds.map((b) => ({ bird: b, common: normalize(b.commonName), sci: normalize(b.scientificName) }));

/**
 * Birds matching what was typed, best first: a banding code ("GBHE") or eBird code
 * ("grbher3"), then common names starting with it, then names where every word typed starts
 * a word ("gr blu her" → Great Blue Heron), then scientific names, then anything containing it.
 */
export function searchBirds(query: string, limit = 10): Bird[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const words = q.split(" ");
  const code = query.trim().toUpperCase();

  const scored: { bird: Bird; score: number }[] = [];
  for (const { bird, common, sci } of index) {
    let score: number | null = null;
    if (bird.bandingCode === code || bird.code === query.trim().toLowerCase()) score = 0;
    else if (common.startsWith(q)) score = 1;
    else if (words.every((w) => common.split(" ").some((cw) => cw.startsWith(w)))) score = 2;
    else if (sci.startsWith(q) || words.every((w) => sci.split(" ").some((sw) => sw.startsWith(w)))) score = 3;
    else if (common.includes(q) || sci.includes(q)) score = 4;
    if (score != null) scored.push({ bird, score });
  }
  return scored
    // Ties: North and Central American birds first (they're the ones with banding codes), then A–Z.
    .sort((a, b) =>
      a.score - b.score ||
      Number(!a.bird.bandingCode) - Number(!b.bird.bandingCode) ||
      a.bird.commonName.localeCompare(b.bird.commonName))
    .slice(0, limit)
    .map((s) => s.bird);
}
