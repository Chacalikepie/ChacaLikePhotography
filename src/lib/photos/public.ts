import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { photoIdsOfAlbums } from "@/lib/albums/lock";
import { publicUrl } from "@/lib/s3";
import type { PublicPhoto } from "./types";

// Only photos that finished processing and are marked public are ever shown on the site
// (inside albums too). Outside albums, see scopeWhere.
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

/** Ids of photos in any password-protected album: they're only ever shown inside it. */
export async function lockedPhotoIds(): Promise<string[]> {
  const albums = await db.album.findMany({
    where: { passwordHash: { not: null } },
    select: { coverPhotoId: true, blocks: { select: { photoId: true, data: true } } },
  });
  return photoIdsOfAlbums(albums);
}

/**
 * Which photos a page shows outside albums. Everything else is only seen inside its album.
 *   favorites: the Favorites page, Timeline and tag pages (★ in the admin)
 *   homepage:  the home page's Highlights
 *   any:       any public photo (the single-photo page, the home page before there are albums)
 * Photos in a locked album are never included, even when starred.
 */
export type PhotoScope = "favorites" | "homepage" | "any";

export async function scopeWhere(scope: PhotoScope): Promise<Prisma.PhotoWhereInput> {
  const locked = await lockedPhotoIds();
  return {
    AND: [
      publicWhere,
      ...(locked.length ? [{ id: { notIn: locked } }] : []),
      ...(scope === "favorites" ? [{ isFavorite: true }] : scope === "homepage" ? [{ onHomepage: true }] : []),
    ],
  };
}

const yearRange = (year: number) => ({ gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) });

export async function getPublicPhotos(
  opts: { scope?: PhotoScope; year?: number; take?: number; tag?: string } = {},
): Promise<PublicPhoto[]> {
  const where: Prisma.PhotoWhereInput = { AND: [await scopeWhere(opts.scope ?? "favorites")] };
  if (opts.tag) where.tags = { some: { tag: { slug: opts.tag } } };
  if (opts.year) where.takenAt = yearRange(opts.year);
  const rows = await db.photo.findMany({
    where,
    select: publicPhotoSelect,
    orderBy: [{ takenAt: "desc" }, { id: "asc" }],
    take: opts.take,
  });
  return rows.filter((r) => r.variants.length).map(toPublicPhoto);
}

/** Years with favorites, newest first. */
export async function getPublicYears(): Promise<{ year: number; count: number }[]> {
  const rows = await db.photo.findMany({ where: await scopeWhere("favorites"), select: { takenAt: true } });
  const counts = new Map<number, number>();
  for (const r of rows) counts.set(r.takenAt.getUTCFullYear(), (counts.get(r.takenAt.getUTCFullYear()) ?? 0) + 1);
  return [...counts].sort((a, b) => b[0] - a[0]).map(([year, count]) => ({ year, count }));
}

/**
 * One public photo (not in a locked album). Favorites get their neighbours among the
 * favorites (newest first) for prev/next; other photos are seen from their album and have none.
 */
export async function getPublicPhotoWithNeighbours(id: string) {
  const row = await db.photo.findFirst({ where: { AND: [{ id }, await scopeWhere("any")] }, select: { ...publicPhotoSelect, isFavorite: true } });
  if (!row) return null;
  if (!row.isFavorite) return { photo: toPublicPhoto(row), newerId: null, olderId: null };

  // Ties on takenAt are broken by id so prev/next is stable.
  const favorites = await scopeWhere("favorites");
  const [newer, older] = await Promise.all([
    db.photo.findFirst({
      where: { AND: [favorites, { OR: [{ takenAt: { gt: row.takenAt } }, { takenAt: row.takenAt, id: { lt: row.id } }] }] },
      orderBy: [{ takenAt: "asc" }, { id: "desc" }],
      select: { id: true },
    }),
    db.photo.findFirst({
      where: { AND: [favorites, { OR: [{ takenAt: { lt: row.takenAt } }, { takenAt: row.takenAt, id: { gt: row.id } }] }] },
      orderBy: [{ takenAt: "desc" }, { id: "asc" }],
      select: { id: true },
    }),
  ]);

  return { photo: toPublicPhoto(row), newerId: newer?.id ?? null, olderId: older?.id ?? null };
}

/**
 * A random photo for each screen shape, for the full-screen home page hero: landscape screens
 * show a landscape photo and phones a portrait one, so neither is cropped to a sliver. Picks
 * from the Highlights and favorites, or any public photo before there are any.
 */
export async function getHeroPhotos(): Promise<{ landscape: PublicPhoto | null; portrait: PublicPhoto | null }> {
  const any = await scopeWhere("any");
  const featured: Prisma.PhotoWhereInput = { AND: [any, { OR: [{ isFavorite: true }, { onHomepage: true }] }] };
  const sized = { width: { not: null }, height: { not: null } };
  let pool = await db.photo.findMany({ where: { AND: [featured, sized] }, select: { id: true, width: true, height: true } });
  if (!pool.length) pool = await db.photo.findMany({ where: { AND: [any, sized] }, select: { id: true, width: true, height: true } });

  const random = <T,>(xs: T[]) => (xs.length ? xs[Math.floor(Math.random() * xs.length)] : undefined);
  const load = async (id: string | undefined) => {
    if (!id) return null;
    const row = await db.photo.findUnique({ where: { id }, select: publicPhotoSelect });
    return row && row.variants.length ? toPublicPhoto(row) : null;
  };
  const [landscape, portrait] = await Promise.all([
    load(random(pool.filter((p) => p.width! >= p.height! * 1.2))?.id),
    load(random(pool.filter((p) => p.height! > p.width!))?.id),
  ]);
  const fallback = landscape || portrait ? null : await load(random(pool)?.id);
  return { landscape: landscape ?? portrait ?? fallback, portrait: portrait ?? landscape ?? fallback };
}

export type PhotoFilters = {
  tag?: string;
  year?: number;
  sort?: "newest" | "oldest";
};

export const PHOTO_PAGE_SIZE = 60;

/** One page of favorites matching the filters (Favorites page + its infinite scroll). */
export async function getPublicPhotosPage(filters: PhotoFilters, offset = 0, limit = PHOTO_PAGE_SIZE) {
  const where: Prisma.PhotoWhereInput = { AND: [await scopeWhere("favorites")] };
  if (filters.tag) where.tags = { some: { tag: { slug: filters.tag } } };
  if (filters.year) where.takenAt = yearRange(filters.year);
  const dir = filters.sort === "oldest" ? "asc" : "desc";
  const [rows, total] = await Promise.all([
    db.photo.findMany({ where, select: publicPhotoSelect, orderBy: [{ takenAt: dir }, { id: "asc" }], skip: offset, take: limit }),
    db.photo.count({ where }),
  ]);
  return { photos: rows.filter((r) => r.variants.length).map(toPublicPhoto), total };
}
