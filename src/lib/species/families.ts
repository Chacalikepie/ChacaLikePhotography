// Bird families from the eBird/Clements taxonomy (small file, safe for any page): the names
// eBird and Merlin use, e.g. Ardeidae → "Herons, Egrets, and Bitterns", and their order.
import data from "./ebird-families.json";

const families = data.families as unknown as Record<string, [number, string]>;

/** Each family's place in the checklist (where its first species sits). */
export const familyPositions: Record<string, number> = Object.fromEntries(Object.entries(families).map(([f, [pos]]) => [f, pos]));

/** eBird's name for a bird family ("Ardeidae" → "Herons, Egrets, and Bitterns"), or null. */
export const birdFamilyName = (family: string | null | undefined) => (family ? (families[family]?.[1] ?? null) : null);

export type FamilySection<T> = { key: string; label: string; species: T[] };

/**
 * Split birds, already in field-guide order, into one section per family, in that order.
 * Birds whose family eBird doesn't know (e.g. added by name only) go together at the end.
 */
export function sectionsByFamily<T extends { family: string | null }>(birds: T[]): FamilySection<T>[] {
  const sections = new Map<string, FamilySection<T>>();
  const other: T[] = [];
  for (const b of birds) {
    const label = birdFamilyName(b.family);
    if (!label) { other.push(b); continue; }
    let s = sections.get(b.family!);
    if (!s) sections.set(b.family!, (s = { key: b.family!, label, species: [] }));
    s.species.push(b);
  }
  const out = [...sections.values()];
  if (other.length) out.push({ key: "other-birds", label: "Other birds", species: other });
  return out;
}
