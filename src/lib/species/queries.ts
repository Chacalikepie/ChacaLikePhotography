import type { SpeciesGroup } from "@prisma/client";
import { db } from "@/lib/db";
import { publicPhotoSelect, scopeWhere, toPublicPhoto } from "@/lib/photos/public";
import type { PublicPhoto } from "@/lib/photos/types";
import { publicUrl } from "@/lib/s3";

const speciesFields = {
  id: true,
  slug: true,
  commonName: true,
  scientificName: true,
  group: true,
  taxonOrder: true,
  family: true,
  ebirdOrder: true,
  platePhotoId: true,
} as const;

export type SpeciesCard = {
  id: string;
  slug: string;
  commonName: string;
  scientificName: string | null;
  group: SpeciesGroup;
  taxonOrder: string | null;
  family: string | null;
  ebirdOrder: number | null;
  count: number;
  photo: PublicPhoto | null;
};

/** Visible photos with these ids (public, processed, not in a locked album), by id. */
async function visiblePhotos(ids: string[]): Promise<Map<string, PublicPhoto>> {
  if (!ids.length) return new Map();
  const rows = await db.photo.findMany({ where: { AND: [await scopeWhere("any"), { id: { in: ids } }] }, select: publicPhotoSelect });
  return new Map(rows.filter((r) => r.variants.length).map((r) => [r.id, toPublicPhoto(r)]));
}

/**
 * Every species with at least one photo visitors can see, for the Wildlife page. Each shows
 * its plate photo, or its newest photo when the plate isn't set (or isn't visible).
 * Counts only include photos visitors can see.
 */
export async function getPublicSpeciesCards(): Promise<SpeciesCard[]> {
  const visible = await scopeWhere("any");
  const rows = await db.species.findMany({
    where: { photos: { some: { photo: visible } } },
    select: {
      ...speciesFields,
      _count: { select: { photos: { where: { photo: visible } } } },
      photos: { where: { photo: visible }, select: { photoId: true }, orderBy: { photo: { takenAt: "desc" } }, take: 1 },
    },
  });
  const photos = await visiblePhotos(rows.flatMap((r) => [r.platePhotoId, r.photos[0]?.photoId].filter((x): x is string => !!x)));
  return rows.map(({ _count, photos: newest, platePhotoId, ...s }) => ({
    ...s,
    count: _count.photos,
    photo: (platePhotoId && photos.get(platePhotoId)) || photos.get(newest[0]?.photoId ?? "") || null,
  }));
}

/** One species' page: its details and every photo visitors can see, newest first. Null if none. */
export async function getPublicSpecies(slug: string) {
  const species = await db.species.findUnique({ where: { slug }, select: { ...speciesFields, blurb: true } });
  if (!species) return null;
  const rows = await db.photo.findMany({
    where: { AND: [await scopeWhere("any"), { species: { some: { speciesId: species.id } } }] },
    select: publicPhotoSelect,
    orderBy: [{ takenAt: "desc" }, { id: "asc" }],
  });
  const photos = rows.filter((r) => r.variants.length).map(toPublicPhoto);
  if (!photos.length) return null;
  const plate = photos.find((p) => p.id === species.platePhotoId) ?? photos[0];
  return { species, photos, plate };
}

/** Slugs of the species visitors can see (sitemap). */
export async function getPublicSpeciesSlugs(): Promise<string[]> {
  const rows = await db.species.findMany({ where: { photos: { some: { photo: await scopeWhere("any") } } }, select: { slug: true } });
  return rows.map((r) => r.slug);
}

/** Species on one photo. */
export async function getPhotoSpecies(photoId: string) {
  const rows = await db.photoSpecies.findMany({
    where: { photoId },
    select: { species: { select: { id: true, slug: true, commonName: true, scientificName: true, group: true } } },
    orderBy: { species: { commonName: "asc" } },
  });
  return rows.map((r) => r.species);
}

/** Every species with its photo count (admin). */
export async function getAdminSpeciesList() {
  const rows = await db.species.findMany({
    select: { ...speciesFields, blurb: true, _count: { select: { photos: true } }, platePhoto: { select: { variants: { where: { size: "thumb", format: "webp" }, select: { key: true } } } } },
  });
  // Without a plate, show the newest photo's thumbnail.
  const newest = await db.photoSpecies.findMany({
    where: { speciesId: { in: rows.filter((r) => !r.platePhoto).map((r) => r.id) } },
    select: { speciesId: true, photo: { select: { takenAt: true, variants: { where: { size: "thumb", format: "webp" }, select: { key: true } } } } },
    orderBy: { photo: { takenAt: "desc" } },
  });
  const thumbOf = new Map<string, string>();
  for (const n of newest) if (!thumbOf.has(n.speciesId) && n.photo.variants[0]) thumbOf.set(n.speciesId, publicUrl(n.photo.variants[0].key));
  return rows.map(({ _count, platePhoto, blurb, ...s }) => ({
    ...s,
    count: _count.photos,
    hasBlurb: !!blurb,
    thumbUrl: platePhoto?.variants[0] ? publicUrl(platePhoto.variants[0].key) : (thumbOf.get(s.id) ?? null),
  }));
}

/** One species with every photo of it, public or not (admin editor). */
export async function getAdminSpecies(id: string) {
  const species = await db.species.findUnique({
    where: { id },
    select: { ...speciesFields, blurb: true, inatTaxonId: true, ebirdCode: true },
  });
  if (!species) return null;
  const photos = await db.photo.findMany({
    where: { species: { some: { speciesId: id } } },
    select: { id: true, originalFilename: true, isPublic: true, takenAt: true, variants: { where: { size: "thumb", format: "webp" }, select: { key: true } } },
    orderBy: { takenAt: "desc" },
  });
  return {
    species,
    photos: photos.map(({ variants, ...p }) => ({ ...p, takenAt: p.takenAt.toISOString(), thumbUrl: variants[0] ? publicUrl(variants[0].key) : null })),
  };
}
