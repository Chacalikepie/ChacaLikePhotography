"use server";

import type { SpeciesGroup } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { tagSlug } from "@/lib/tags/normalize";
import { birdByCode, ebirdFields, ebirdOrder, searchBirds } from "./ebird";
import { getTaxon, searchTaxa, type TaxonMatch } from "./inat";
import { ebirdPosition, GROUPS } from "./taxonomy";
import type { BirdMatch, SpeciesOption, SpeciesRef } from "./types";

const photoIds = z.array(z.string().min(1)).min(1).max(5_000);
const refSchema = z.union([
  z.object({ id: z.string().min(1) }),
  z.object({ ebirdCode: z.string().regex(/^[a-z0-9]{3,12}$/) }),
  z.object({ inatTaxonId: z.number().int().positive() }),
  z.object({ name: z.string().trim().min(1).max(100) }),
]);
const refs = z.array(refSchema).max(20);

function revalidateWildlife() {
  revalidatePath("/admin/library");
  revalidatePath("/admin/wildlife", "layout");
  revalidatePath("/wildlife", "layout");
  revalidatePath("/photo/[id]", "page");
}

/** A bird's checklist position: from its eBird code, else by scientific name or family. */
const birdOrder = (ebirdCode: string | null, scientificName: string | null, family: string | null) =>
  (ebirdCode ? birdByCode(ebirdCode)?.position : null) ?? ebirdPosition(ebirdOrder, scientificName, family);

/** A slug no other species has: "snowy-egret", else "snowy-egret-egretta-thula", else "-2", "-3"… */
async function uniqueSlug(name: string, scientificName: string | null, exceptId?: string) {
  const base = tagSlug(name) || "species";
  const candidates = [base, ...(scientificName ? [`${base}-${tagSlug(scientificName)}`] : [])];
  for (let i = 2; candidates.length < 50; i++) candidates.push(`${base}-${i}`);
  for (const slug of candidates) {
    const taken = await db.species.findUnique({ where: { slug }, select: { id: true } });
    if (!taken || taken.id === exceptId) return slug;
  }
  throw new Error("Couldn't find a free URL for this species");
}

/** Species ids for what was picked, creating species picked from eBird or iNaturalist (or typed) on first use. */
async function resolveRefs(list: SpeciesRef[]): Promise<string[]> {
  const out: string[] = [];
  for (const ref of refs.parse(list)) {
    if ("id" in ref) {
      const s = await db.species.findUnique({ where: { id: ref.id }, select: { id: true } });
      if (s) out.push(s.id);
    } else if ("ebirdCode" in ref) {
      const existing = await db.species.findUnique({ where: { ebirdCode: ref.ebirdCode }, select: { id: true } });
      if (existing) { out.push(existing.id); continue; }
      const b = birdByCode(ref.ebirdCode);
      if (!b) throw new Error("That isn't a bird species in the eBird taxonomy");
      // A bird you already have that isn't linked to eBird yet (e.g. picked from iNaturalist
      // earlier) becomes this one, with eBird's names; its URL stays the same.
      const unlinked = await db.species.findFirst({
        where: { ebirdCode: null, group: "BIRDS", scientificName: { equals: b.scientificName, mode: "insensitive" } },
        select: { id: true },
      });
      const s = unlinked
        ? await db.species.update({ where: { id: unlinked.id }, data: ebirdFields(b), select: { id: true } })
        : await db.species.create({ data: { slug: await uniqueSlug(b.commonName, b.scientificName), ...ebirdFields(b) }, select: { id: true } });
      out.push(s.id);
    } else if ("inatTaxonId" in ref) {
      const existing = await db.species.findUnique({ where: { inatTaxonId: ref.inatTaxonId }, select: { id: true } });
      if (existing) { out.push(existing.id); continue; }
      const t = await getTaxon(ref.inatTaxonId);
      if (!t) throw new Error("That isn't an animal on iNaturalist");
      const commonName = t.commonName ?? t.scientificName;
      const s = await db.species.create({
        data: {
          slug: await uniqueSlug(commonName, t.scientificName),
          commonName,
          scientificName: t.scientificName,
          group: t.group,
          taxonOrder: t.taxonOrder,
          family: t.family,
          ebirdOrder: t.group === "BIRDS" ? birdOrder(null, t.scientificName, t.family) : null,
          inatTaxonId: t.inatTaxonId,
        },
        select: { id: true },
      });
      out.push(s.id);
    } else {
      // Typed by hand (not in eBird, or iNaturalist unreachable): reuse a species with that name, else create one.
      const slug = tagSlug(ref.name);
      const existing = await db.species.findUnique({ where: { slug }, select: { id: true } });
      out.push(existing?.id ?? (await db.species.create({ data: { slug: await uniqueSlug(ref.name, null), commonName: ref.name }, select: { id: true } })).id);
    }
  }
  return [...new Set(out)];
}

/** Species left with no photos and nothing written about them are removed. */
async function deleteUnusedSpecies() {
  await db.species.deleteMany({ where: { photos: { none: {} }, OR: [{ blurb: null }, { blurb: "" }] } });
}

export type SpeciesSearch = { local: SpeciesOption[]; birds: BirdMatch[]; inat: TaxonMatch[]; inatError: string | null };

/**
 * For the species picker: your species first, then birds from eBird, then other animals from
 * iNaturalist (birds are left out there, so every bird uses eBird's names, as Merlin does).
 */
export async function searchSpecies(query: string): Promise<SpeciesSearch> {
  await requireAdmin();
  const q = z.string().trim().max(100).parse(query);
  if (q.length < 2) return { local: [], birds: [], inat: [], inatError: null };
  const contains = { contains: q, mode: "insensitive" as const };
  const birds = searchBirds(q, 12);
  const [local, inat] = await Promise.all([
    db.species.findMany({
      // Also finds birds you have when searching by banding code ("GBHE"), including ones not linked to eBird yet.
      where: {
        OR: [
          { commonName: contains },
          { scientificName: contains },
          { ebirdCode: { in: birds.map((b) => b.code) } },
          { group: "BIRDS", scientificName: { in: birds.map((b) => b.scientificName) } },
        ],
      },
      select: { id: true, commonName: true, scientificName: true, group: true, inatTaxonId: true, ebirdCode: true },
      orderBy: { commonName: "asc" },
      take: 8,
    }),
    searchTaxa(q).then((r) => ({ r, err: null }), (e: unknown) => ({ r: [] as TaxonMatch[], err: e instanceof Error ? e.message : "unreachable" })),
  ]);
  const haveInat = new Set(local.map((s) => s.inatTaxonId).filter((x) => x != null));
  const haveBird = new Set(local.flatMap((s) => [s.ebirdCode, s.group === "BIRDS" ? s.scientificName?.toLowerCase() : null]).filter((x) => x != null));
  return {
    local: local.map((s) => ({ id: s.id, commonName: s.commonName, scientificName: s.scientificName, group: s.group })),
    birds: birds
      .filter((b) => !haveBird.has(b.code) && !haveBird.has(b.scientificName.toLowerCase()))
      .map((b) => ({ ebirdCode: b.code, commonName: b.commonName, scientificName: b.scientificName, bandingCode: b.bandingCode })),
    inat: inat.r.filter((t) => t.group !== "BIRDS" && !haveInat.has(t.inatTaxonId)),
    inatError: inat.err,
  };
}

/** Replace a photo's species (photo page). */
export async function setPhotoSpecies(photoId: string, list: SpeciesRef[]) {
  await requireAdmin();
  const ids = await resolveRefs(list);
  await db.$transaction([
    db.photoSpecies.deleteMany({ where: { photoId, speciesId: { notIn: ids } } }),
    db.photoSpecies.createMany({ data: ids.map((speciesId) => ({ photoId, speciesId })), skipDuplicates: true }),
  ]);
  await deleteUnusedSpecies();
  revalidateWildlife();
}

/** Add species to many photos (library bulk action). */
export async function addSpeciesToPhotos(ids: string[], list: SpeciesRef[]) {
  await requireAdmin();
  const photos = photoIds.parse(ids);
  const species = await resolveRefs(list);
  await db.photoSpecies.createMany({
    data: photos.flatMap((photoId) => species.map((speciesId) => ({ photoId, speciesId }))),
    skipDuplicates: true,
  });
  revalidateWildlife();
}

/** Remove one species from many photos (library bulk action). */
export async function removeSpeciesFromPhotos(ids: string[], speciesId: string) {
  await requireAdmin();
  await db.photoSpecies.deleteMany({ where: { photoId: { in: photoIds.parse(ids) }, speciesId } });
  await deleteUnusedSpecies();
  revalidateWildlife();
}

const detailsSchema = z.object({
  commonName: z.string().trim().min(1).max(100),
  scientificName: z.string().trim().max(150),
  group: z.enum(GROUPS.map((g) => g.group) as [SpeciesGroup, ...SpeciesGroup[]]),
  taxonOrder: z.string().trim().max(100),
  family: z.string().trim().max(100),
  blurb: z.string().max(10_000),
});

export type SpeciesUpdateResult = { ok: true; slug: string } | { ok: false; error: string };

/** Edit a species' names, taxonomy and blurb. Renaming changes its URL. */
export async function updateSpecies(id: string, input: z.infer<typeof detailsSchema>): Promise<SpeciesUpdateResult> {
  await requireAdmin();
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Every species needs a common name" };
  const d = parsed.data;
  const empty = (s: string) => s || null;
  if (!tagSlug(d.commonName)) return { ok: false, error: "The common name needs at least one letter or number" };
  const scientificName = empty(d.scientificName);
  const family = empty(d.family);
  const current = await db.species.findUnique({ where: { id }, select: { commonName: true, slug: true, ebirdCode: true } });
  if (!current) return { ok: false, error: "This species no longer exists" };
  const slug = current.commonName === d.commonName ? current.slug : await uniqueSlug(d.commonName, scientificName, id);
  await db.species.update({
    where: { id },
    data: {
      slug,
      commonName: d.commonName,
      scientificName,
      group: d.group,
      taxonOrder: empty(d.taxonOrder),
      family,
      ebirdOrder: d.group === "BIRDS" ? birdOrder(current.ebirdCode, scientificName, family) : null,
      blurb: d.blurb.trim() || null,
    },
  });
  revalidateWildlife();
  return { ok: true, slug };
}

/** The photo on a species' card and page; null goes back to the newest photo. */
export async function setSpeciesPlate(id: string, photoId: string | null) {
  await requireAdmin();
  if (photoId) {
    const linked = await db.photoSpecies.findUnique({ where: { photoId_speciesId: { photoId, speciesId: id } } });
    if (!linked) throw new Error("That photo isn't of this species");
  }
  await db.species.update({ where: { id }, data: { platePhotoId: photoId } });
  revalidateWildlife();
}

/** Delete a species. Its photos are kept; they just aren't linked to it any more. */
export async function deleteSpecies(id: string) {
  await requireAdmin();
  await db.species.delete({ where: { id } }).catch(() => null);
  revalidateWildlife();
}
