import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { publicUrl } from "@/lib/s3";

const libraryPhoto = {
  id: true,
  originalFilename: true,
  takenAt: true,
  takenAtSource: true,
  status: true,
  error: true,
  width: true,
  height: true,
  placeholder: true,
  isFavorite: true,
  onHomepage: true,
  isPublic: true,
  tags: { select: { tag: { select: { name: true } } } },
  variants: { where: { size: "thumb", format: "webp" }, select: { key: true } },
} satisfies Prisma.PhotoSelect;

export type LibraryPhoto = Omit<Prisma.PhotoGetPayload<{ select: typeof libraryPhoto }>, "variants" | "tags"> & {
  thumbUrl: string | null;
  tags: string[];
};

export async function getLibraryPhotos(filter: { year?: number; tag?: string } = {}): Promise<LibraryPhoto[]> {
  const where: Prisma.PhotoWhereInput = filter.year
    ? { takenAt: { gte: new Date(Date.UTC(filter.year, 0, 1)), lt: new Date(Date.UTC(filter.year + 1, 0, 1)) } }
    : {};
  if (filter.tag) where.tags = { some: { tag: { slug: filter.tag } } };

  const rows = await db.photo.findMany({ where, select: libraryPhoto, orderBy: { takenAt: "desc" } });
  return rows.map(({ variants, tags, ...p }) => ({
    ...p,
    tags: tags.map((t) => t.tag.name),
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
