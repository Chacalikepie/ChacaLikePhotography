// Client-safe species shapes, shared by server actions and the species picker.
import type { SpeciesGroup } from "@prisma/client";

/** A species you already have. */
export type SpeciesOption = { id: string; commonName: string; scientificName: string | null; group: SpeciesGroup };

/** A bird from the eBird taxonomy. */
export type BirdMatch = { ebirdCode: string; commonName: string; scientificName: string; bandingCode: string | null };

/** What the picker hands the server: an existing species, an eBird bird, an iNaturalist taxon, or a typed name. */
export type SpeciesRef = { id: string } | { ebirdCode: string } | { inatTaxonId: number } | { name: string };

/** One chip in the picker. */
export type SpeciesChoice = { key: string; label: string; sublabel: string | null; ref: SpeciesRef };

export const choiceFromSpecies = (s: Pick<SpeciesOption, "id" | "commonName" | "scientificName">): SpeciesChoice => ({
  key: `id:${s.id}`,
  label: s.commonName,
  sublabel: s.scientificName,
  ref: { id: s.id },
});
