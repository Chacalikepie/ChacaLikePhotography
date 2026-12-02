// Pure species helpers (no DB, no network): groups, field-guide order, sorting.
import type { SpeciesGroup } from "@prisma/client";

/** Groups in the order the Wildlife page shows them, with their labels and URL forms. */
export const GROUPS: { group: SpeciesGroup; label: string; slug: string }[] = [
  { group: "BIRDS", label: "Birds", slug: "birds" },
  { group: "MAMMALS", label: "Mammals", slug: "mammals" },
  { group: "REPTILES", label: "Reptiles", slug: "reptiles" },
  { group: "AMPHIBIANS", label: "Amphibians", slug: "amphibians" },
  { group: "FISH", label: "Fish", slug: "fish" },
  { group: "INSECTS", label: "Insects", slug: "insects" },
  { group: "ARACHNIDS", label: "Spiders & kin", slug: "arachnids" },
  { group: "OTHER", label: "Other animals", slug: "other" },
];

export const groupLabel = (g: SpeciesGroup) => GROUPS.find((x) => x.group === g)!.label;
export const groupBySlug = (slug: string | undefined) => GROUPS.find((x) => x.slug === slug)?.group;

/**
 * Which group an iNaturalist taxon belongs to, from its class (or iconic taxon).
 * Ray-finned, cartilaginous and lobe-finned fish all count as fish.
 */
export function groupFromClass(className: string | null | undefined): SpeciesGroup {
  switch (className) {
    case "Aves": return "BIRDS";
    case "Mammalia": return "MAMMALS";
    case "Reptilia": return "REPTILES";
    case "Amphibia": return "AMPHIBIANS";
    case "Actinopterygii": case "Elasmobranchii": case "Chondrichthyes": case "Sarcopterygii": case "Myxini": case "Petromyzonti":
      return "FISH";
    case "Insecta": return "INSECTS";
    case "Arachnida": return "ARACHNIDS";
    default: return "OTHER";
  }
}

export type EbirdOrder = { species: Record<string, number>; families: Record<string, number> };

/**
 * A bird's place in the eBird/Clements checklist (field-guide order). iNaturalist and eBird
 * occasionally disagree on a scientific name after a split; then the bird goes at the end
 * of its family, so it still sits with its relatives.
 */
export function ebirdPosition(table: EbirdOrder, scientificName: string | null, family: string | null): number | null {
  if (scientificName) {
    const exact = table.species[scientificName];
    if (exact != null) return exact;
    // A subspecies ("Ardea alba egretta") sorts as its species.
    const binomial = scientificName.split(/\s+/).slice(0, 2).join(" ");
    if (table.species[binomial] != null) return table.species[binomial];
  }
  if (family && table.families[family] != null) {
    // Just before the next family starts.
    const next = Object.values(table.families).filter((n) => n > table.families[family]).sort((a, b) => a - b)[0];
    return next != null ? next - 0.5 : table.families[family] + 0.5;
  }
  return null;
}

export type SortableSpecies = {
  commonName: string;
  group: SpeciesGroup;
  taxonOrder: string | null;
  family: string | null;
  ebirdOrder: number | null;
};

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });
const groupIndex = (g: SpeciesGroup) => GROUPS.findIndex((x) => x.group === g);
/** Unknowns sort after knowns. */
const nullsLast = (a: string | null, b: string | null) => (a == null ? (b == null ? 0 : 1) : b == null ? -1 : byName(a, b));

/**
 * Field-guide order: by group; birds by their checklist position, other animals by
 * taxonomic order, then family, then name. Anything without taxonomy goes last in its group.
 */
export function compareTaxonomic(a: SortableSpecies, b: SortableSpecies): number {
  const g = groupIndex(a.group) - groupIndex(b.group);
  if (g) return g;
  if (a.group === "BIRDS") {
    const ea = a.ebirdOrder ?? Infinity, eb = b.ebirdOrder ?? Infinity;
    if (ea !== eb) return ea - eb;
  }
  return nullsLast(a.taxonOrder, b.taxonOrder) || nullsLast(a.family, b.family) || byName(a.commonName, b.commonName);
}

export const compareAlphabetical = (a: SortableSpecies, b: SortableSpecies) => byName(a.commonName, b.commonName);
