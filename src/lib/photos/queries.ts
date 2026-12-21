import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { publicUrl } from "@/lib/s3";

const libraryPhoto = {
  id: true,
  originalFilename: true,
  takenAt: true,
  takenAtSource: true,
  createdAt: true,
  status: true,
  error: true,
  width: true,
  height: true,
  placeholder: true,
  isFavorite: true,
  onHomepage: true,
  isPublic: true,
  tags: { select: { tag: { select: { name: true } } } },
  species: { select: { species: { select: { id: true, commonName: true } } } },
  variants: { where: { size: "thumb", format: "webp" }, select: { key: true } },
} satisfies Prisma.PhotoSelect;

export type LibraryPhoto = Omit<Prisma.PhotoGetPayload<{ select: typeof libraryPhoto }>, "variants" | "tags" | "species"> & {
  thumbUrl: string | null;
  tags: string[];
  species: { id: string; commonName: string }[];
};

export type LibraryFilter = {
  year?: number;
  /** 1–12. With a year, that one month; on its own, that month in every year. */
  month?: number;
  tag?: string;
  /** Tag slugs to leave out: photos with any of these are hidden. */
  excludeTags?: string[];
  /** "yes": photos with a species; "no": photos without one. */
  wildlife?: "yes" | "no";
  species?: string; // species slug
  /** "yes": photos in at least one album; "no": photos in none. */
  inAlbum?: "yes" | "no";
  /** "yes"/"no": only photos that are / aren't favourites. */
  favorite?: "yes" | "no";
  /** "yes"/"no": only photos that are / aren't on the home page. */
  home?: "yes" | "no";
  /** "taken": by capture date (default); "added": most recently uploaded first. */
  sort?: "taken" | "added";
};

export async function getLibraryPhotos(filter: LibraryFilter = {}): Promise<LibraryPhoto[]> {
  const where: Prisma.PhotoWhereInput = {};
  const and: Prisma.PhotoWhereInput[] = [];
  const { year, month } = filter;
  if (year && month) where.takenAt = { gte: new Date(Date.UTC(year, month - 1, 1)), lt: new Date(Date.UTC(year, month, 1)) };
  else if (year) where.takenAt = { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) };
  else if (month) {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Photo" WHERE EXTRACT(MONTH FROM "takenAt") = ${month}`;
    and.push({ id: { in: rows.map((r) => r.id) } });
  }
  if (filter.tag || filter.excludeTags?.length) {
    where.tags = {
      ...(filter.tag && { some: { tag: { slug: filter.tag } } }),
      ...(filter.excludeTags?.length && { none: { tag: { slug: { in: filter.excludeTags } } } }),
    };
  }
  if (filter.species) where.species = { some: { species: { slug: filter.species } } };
  else if (filter.wildlife === "yes") where.species = { some: {} };
  else if (filter.wildlife === "no") where.species = { none: {} };
  if (filter.inAlbum) {
    const ids = await getPhotoIdsInAlbums();
    and.push({ id: filter.inAlbum === "yes" ? { in: ids } : { notIn: ids } });
  }
  if (filter.favorite) where.isFavorite = filter.favorite === "yes";
  if (filter.home) where.onHomepage = filter.home === "yes";
  if (and.length) where.AND = and;

  const rows = await db.photo.findMany({ where, select: libraryPhoto, orderBy: filter.sort === "added" ? [{ createdAt: "desc" }, { id: "asc" }] : [{ takenAt: "desc" }, { id: "asc" }] });
  return rows.map(({ variants, tags, species, ...p }) => ({
    ...p,
    tags: tags.map((t) => t.tag.name),
    species: species.map((s) => s.species),
    thumbUrl: variants[0] ? publicUrl(variants[0].key) : null,
  }));
}

/** Years that have photos, with counts, for the library's year filter. */
export async function getPhotoYears(): Promise<{ year: number; count: number }[]> {
  const rows = await db.$queryRaw<{ year: number; count: bigint }[]>`
    SELECT EXTRACT(YEAR FROM "takenAt")::int AS year, COUNT(*) AS count
    FROM "Photo" GROUP BY 1 ORDER BY 1 DESC`;
  return rows.map((r) => ({ year: r.year, count: Number(r.count) }));
}

/** Months that have photos (in `year`, or across all years), with counts, for the month filter. */
export async function getPhotoMonths(year?: number): Promise<{ month: number; count: number }[]> {
  const rows = year
    ? await db.$queryRaw<{ month: number; count: bigint }[]>`
        SELECT EXTRACT(MONTH FROM "takenAt")::int AS month, COUNT(*) AS count
        FROM "Photo" WHERE EXTRACT(YEAR FROM "takenAt") = ${year} GROUP BY 1 ORDER BY 1`
    : await db.$queryRaw<{ month: number; count: bigint }[]>`
        SELECT EXTRACT(MONTH FROM "takenAt")::int AS month, COUNT(*) AS count
        FROM "Photo" GROUP BY 1 ORDER BY 1`;
  return rows.map((r) => ({ month: r.month, count: Number(r.count) }));
}

/**
 * Every photo that appears in some album: as a photo block, or inside a block's photo list
 * (Story photo groups and pages). Covers alone don't count.
 */
export async function getPhotoIdsInAlbums(): Promise<string[]> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT "photoId" AS id FROM "AlbumBlock" WHERE "photoId" IS NOT NULL
    UNION
    SELECT jsonb_array_elements_text(data->'photoIds') AS id FROM "AlbumBlock"
    WHERE jsonb_typeof(data->'photoIds') = 'array'`;
  return rows.map((r) => r.id);
}
