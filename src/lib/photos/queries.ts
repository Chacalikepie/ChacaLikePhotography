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
  tag?: string;
  /** Tag slugs to leave out: photos with any of these are hidden. */
  excludeTags?: string[];
  /** "yes": photos with a species; "no": photos without one. */
  wildlife?: "yes" | "no";
  species?: string; // species slug
  /** "taken": by capture date (default); "added": most recently uploaded first. */
  sort?: "taken" | "added";
};

export async function getLibraryPhotos(filter: LibraryFilter = {}): Promise<LibraryPhoto[]> {
  const where: Prisma.PhotoWhereInput = filter.year
    ? { takenAt: { gte: new Date(Date.UTC(filter.year, 0, 1)), lt: new Date(Date.UTC(filter.year + 1, 0, 1)) } }
    : {};
  if (filter.tag || filter.excludeTags?.length) {
    where.tags = {
      ...(filter.tag && { some: { tag: { slug: filter.tag } } }),
      ...(filter.excludeTags?.length && { none: { tag: { slug: { in: filter.excludeTags } } } }),
    };
  }
  if (filter.species) where.species = { some: { species: { slug: filter.species } } };
  else if (filter.wildlife === "yes") where.species = { some: {} };
  else if (filter.wildlife === "no") where.species = { none: {} };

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
