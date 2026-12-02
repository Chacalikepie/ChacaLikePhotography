import { groupFromClass } from "./taxonomy";
import type { SpeciesGroup } from "@prisma/client";

// iNaturalist's public API (no key). Only the admin calls it, and only with the name typed.
const API = "https://api.inaturalist.org/v1";
const ANIMALIA = 1;
const HEADERS = { "User-Agent": "photo-portfolio-admin/1.0", Accept: "application/json" };

export type TaxonMatch = {
  inatTaxonId: number;
  commonName: string | null;
  scientificName: string;
  rank: string;
  group: SpeciesGroup;
};

export type TaxonDetails = TaxonMatch & { taxonOrder: string | null; family: string | null };

type ApiTaxon = {
  id: number;
  name: string;
  rank: string;
  rank_level: number;
  preferred_common_name?: string;
  iconic_taxon_name?: string;
  ancestors?: { rank: string; name: string }[];
};

async function get(path: string): Promise<ApiTaxon[]> {
  const res = await fetch(`${API}${path}`, { headers: HEADERS, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`iNaturalist answered ${res.status}`);
  return ((await res.json()) as { results: ApiTaxon[] }).results;
}

/** Animal species (and subspecies) matching a common or scientific name. */
export async function searchTaxa(q: string): Promise<TaxonMatch[]> {
  const params = new URLSearchParams({ q, taxon_id: String(ANIMALIA), is_active: "true", per_page: "15", locale: "en" });
  const results = await get(`/taxa/autocomplete?${params}`);
  return results
    .filter((t) => t.rank_level <= 10) // species level and below; not "gulls" or "cats"
    .slice(0, 10)
    .map((t) => ({
      inatTaxonId: t.id,
      commonName: t.preferred_common_name ?? null,
      scientificName: t.name,
      rank: t.rank,
      group: groupFromClass(t.iconic_taxon_name),
    }));
}

/** One taxon with its class, order and family (from its ancestors). */
export async function getTaxon(id: number): Promise<TaxonDetails | null> {
  const [t] = await get(`/taxa/${id}?locale=en`);
  if (!t) return null;
  const rank = (r: string) => t.ancestors?.find((a) => a.rank === r)?.name ?? null;
  if (rank("kingdom") !== "Animalia") return null;
  return {
    inatTaxonId: t.id,
    commonName: t.preferred_common_name ?? null,
    scientificName: t.name,
    rank: t.rank,
    group: groupFromClass(rank("class") ?? t.iconic_taxon_name),
    taxonOrder: rank("order"),
    family: rank("family"),
  };
}
