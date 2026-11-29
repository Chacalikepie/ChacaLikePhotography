import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { publicUrl } from "@/lib/s3";
import type { PublicPhoto } from "./types";

// Only photos that finished processing and are marked public are ever shown on the site.
export const publicWhere = { status: "READY", isPublic: true } satisfies Prisma.PhotoWhereInput;

// GPS is deliberately NOT selected: coordinates can reveal where you live.
export const publicPhotoSelect = {
  id: true,
  title: true,
  caption: true,
  alt: true,
  originalFilename: true,
  width: true,
  height: true,
  placeholder: true,
  takenAt: true,
  cameraMake: true,
  cameraModel: true,
  lens: true,
  focalLength: true,
  aperture: true,
  shutter: true,
  iso: true,
  variants: { where: { format: "webp" }, select: { size: true, key: true, width: true, height: true } },
} satisfies Prisma.PhotoSelect;

type Row = Prisma.PhotoGetPayload<{ select: typeof publicPhotoSelect }>;

const ORDER = ["thumb", "medium", "large"];

/** Convert a DB row into plain, client-safe data (dates as ISO strings, URLs resolved). */
export function toPublicPhoto(row: Row): PublicPhoto {
  const sources = [...row.variants]
    .sort((a, b) => ORDER.indexOf(a.size) - ORDER.indexOf(b.size))
    .map((v) => ({ src: publicUrl(v.key), width: v.width, height: v.height }));
  const largest = sources.at(-1);

  return {
    id: row.id,
    title: row.title,
    caption: row.caption,
    alt: row.alt ?? row.title ?? row.caption ?? "Photo",
    width: row.width ?? largest?.width ?? 1,
    height: row.height ?? largest?.height ?? 1,
    placeholder: row.placeholder,
    takenAt: row.takenAt.toISOString(),
    sources,
    exif: {
      cameraMake: row.cameraMake,
      cameraModel: row.cameraModel,
      lens: row.lens,
      focalLength: row.focalLength,
      aperture: row.aperture,
      shutter: row.shutter,
      iso: row.iso,
    },
  };
}

export async function getPublicPhotos(
  opts: { year?: number; take?: number; favouritesOnly?: boolean; tag?: string } = {},
): Promise<PublicPhoto[]> {
  const where: Prisma.PhotoWhereInput = { ...publicWhere, ...(opts.favouritesOnly ? { isFavorite: true } : {}) };
  if (opts.tag) where.tags = { some: { tag: { slug: opts.tag } } };
  if (opts.year) {
    where.takenAt = { gte: new Date(Date.UTC(opts.year, 0, 1)), lt: new Date(Date.UTC(opts.year + 1, 0, 1)) };
  }
  const rows = await db.photo.findMany({
    where,
    select: publicPhotoSelect,
    orderBy: [{ takenAt: "desc" }, { id: "asc" }],
    take: opts.take,
  });
  return rows.filter((r) => r.variants.length).map(toPublicPhoto);
}

export async function getPublicYears(): Promise<{ year: number; count: number }[]> {
  const rows = await db.$queryRaw<{ year: number; count: bigint }[]>`
    SELECT EXTRACT(YEAR FROM "takenAt")::int AS year, COUNT(*) AS count
    FROM "Photo" WHERE status = 'READY' AND "isPublic" = true
    GROUP BY 1 ORDER BY 1 DESC`;
  return rows.map((r) => ({ year: r.year, count: Number(r.count) }));
}

/** One public photo plus its neighbours in timeline order (newest first). */
export async function getPublicPhotoWithNeighbours(id: string) {
  const row = await db.photo.findFirst({ where: { id, ...publicWhere }, select: publicPhotoSelect });
  if (!row) return null;

  // Ties on takenAt are broken by id so prev/next is stable.
  const [newer, older] = await Promise.all([
    db.photo.findFirst({
      where: { ...publicWhere, OR: [{ takenAt: { gt: row.takenAt } }, { takenAt: row.takenAt, id: { lt: row.id } }] },
      orderBy: [{ takenAt: "asc" }, { id: "desc" }],
      select: { id: true },
    }),
    db.photo.findFirst({
      where: { ...publicWhere, OR: [{ takenAt: { lt: row.takenAt } }, { takenAt: row.takenAt, id: { gt: row.id } }] },
      orderBy: [{ takenAt: "desc" }, { id: "asc" }],
      select: { id: true },
    }),
  ]);

  return { photo: toPublicPhoto(row), newerId: newer?.id ?? null, olderId: older?.id ?? null };
}

/**
 * A random public photo for each screen shape, for the full-screen home page hero:
 * landscape screens show a landscape photo and phones a portrait one, so neither is
 * cropped to a sliver. Falls back to any photo when one shape is missing.
 */
export async function getHeroPhotos(): Promise<{ landscape: PublicPhoto | null; portrait: PublicPhoto | null }> {
  const pick = async (shape: "landscape" | "portrait" | "any") => {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Photo"
      WHERE status = 'READY' AND "isPublic" = true AND width IS NOT NULL AND height IS NOT NULL
        AND (${shape} = 'any' OR (${shape} = 'landscape' AND width >= height * 1.2) OR (${shape} = 'portrait' AND height > width))
      ORDER BY random() LIMIT 1`;
    if (!rows[0]) return null;
    const row = await db.photo.findUnique({ where: { id: rows[0].id }, select: publicPhotoSelect });
    return row && row.variants.length ? toPublicPhoto(row) : null;
  };
  const [landscape, portrait] = await Promise.all([pick("landscape"), pick("portrait")]);
  const fallback = landscape || portrait ? null : await pick("any");
  return { landscape: landscape ?? portrait ?? fallback, portrait: portrait ?? landscape ?? fallback };
}

export type PhotoFilters = {
  tag?: string;
  year?: number;
  favourites?: boolean;
  sort?: "newest" | "oldest";
};

export const PHOTO_PAGE_SIZE = 60;

/** One page of public photos matching the filters (Photos page + its infinite scroll). */
export async function getPublicPhotosPage(filters: PhotoFilters, offset = 0, limit = PHOTO_PAGE_SIZE) {
  const where: Prisma.PhotoWhereInput = { ...publicWhere };
  if (filters.tag) where.tags = { some: { tag: { slug: filters.tag } } };
  if (filters.favourites) where.isFavorite = true;
  if (filters.year) {
    where.takenAt = { gte: new Date(Date.UTC(filters.year, 0, 1)), lt: new Date(Date.UTC(filters.year + 1, 0, 1)) };
  }
  const dir = filters.sort === "oldest" ? "asc" : "desc";
  const [rows, total] = await Promise.all([
    db.photo.findMany({ where, select: publicPhotoSelect, orderBy: [{ takenAt: dir }, { id: "asc" }], skip: offset, take: limit }),
    db.photo.count({ where }),
  ]);
  return { photos: rows.filter((r) => r.variants.length).map(toPublicPhoto), total };
}
