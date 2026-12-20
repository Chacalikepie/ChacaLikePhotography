import type { Album, AlbumBlock as DbBlock, Prisma } from "@prisma/client";
import { cache } from "react";
import { db } from "@/lib/db";
import { publicPhotoSelect, publicWhere, toPublicPhoto } from "@/lib/photos/public";
import type { PublicPhoto } from "@/lib/photos/types";
import { allPhotoIds, photoIdsInOrder } from "./blocks";
import { canViewAlbum } from "./lock";
import type { AlbumBlock, AlbumState, BlockData, LayoutOptions, PhotoMap } from "./types";

const toDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export function toAlbumBlock(b: DbBlock): AlbumBlock {
  return {
    id: b.id,
    type: b.type,
    photoId: b.photoId,
    data: (b.data ?? {}) as BlockData,
    gridX: b.gridX,
    gridY: b.gridY,
    gridW: b.gridW,
    gridH: b.gridH,
  };
}

export function toAlbumState(album: Album & { blocks: DbBlock[] }): AlbumState {
  return {
    title: album.title,
    slug: album.slug,
    description: album.description,
    location: album.location,
    startDate: toDay(album.startDate),
    endDate: toDay(album.endDate),
    coverPhotoId: album.coverPhotoId,
    isPublished: album.isPublished,
    showInAlbums: album.showInAlbums,
    mapLat: album.mapLat,
    mapLng: album.mapLng,
    layoutType: album.layoutType,
    layoutOptions: (album.layoutOptions ?? {}) as LayoutOptions,
    blocks: album.blocks.map(toAlbumBlock),
  };
}

const orderedBlocks = { blocks: { orderBy: { order: "asc" } } } satisfies Prisma.AlbumInclude;

async function photoMap(ids: string[], where: Prisma.PhotoWhereInput): Promise<PhotoMap> {
  if (!ids.length) return {};
  const rows = await db.photo.findMany({ where: { ...where, id: { in: ids } }, select: publicPhotoSelect });
  return Object.fromEntries(rows.filter((r) => r.variants.length).map((r) => [r.id, toPublicPhoto(r)]));
}

/** Everything the album editor needs, including photos that are private or still processing. */
export async function getAlbumForEditor(id: string) {
  const album = await db.album.findUnique({
    where: { id },
    include: { ...orderedBlocks, autoTags: { select: { tag: { select: { name: true } } }, orderBy: { tag: { name: "asc" } } } },
  });
  if (!album) return null;
  const state = toAlbumState(album);
  const ids = [...allPhotoIds(state.blocks), ...(state.coverPhotoId ? [state.coverPhotoId] : [])];
  return {
    id: album.id,
    state,
    locked: !!album.passwordHash,
    autoTags: album.autoTags.map((a) => a.tag.name),
    photos: await photoMap(ids, { status: "READY" }),
  };
}

/**
 * Published album for the public site. Hidden photos are dropped. A locked album the visitor
 * hasn't entered the password for comes back as just its title: no photos, no blocks.
 *
 * `readCookie: false` (the cached album page) treats every locked album as locked without
 * looking at the visitor's cookies; visitors who've unlocked it get the uncached page.
 */
export async function getPublishedAlbum(slug: string, { readCookie }: { readCookie: boolean }) {
  const album = await db.album.findFirst({ where: { slug, isPublished: true }, include: orderedBlocks });
  if (!album) return null;
  if (album.passwordHash && !(readCookie && (await canViewAlbum(album)))) {
    return { locked: true as const, id: album.id, slug: album.slug, title: album.title };
  }
  return { locked: false as const, ...(await withPublicPhotos(album)) };
}

/** Any album (published or not), as the public site would show it. Used by the print route. */
export async function getAlbumForPrint(id: string) {
  const album = await db.album.findUnique({ where: { id }, include: orderedBlocks });
  return album ? withPublicPhotos(album, { status: "READY" }) : null;
}

async function withPublicPhotos(album: Album & { blocks: DbBlock[] }, where: Prisma.PhotoWhereInput = publicWhere) {
  const state = toAlbumState(album);
  const ids = [...allPhotoIds(state.blocks), ...(state.coverPhotoId ? [state.coverPhotoId] : [])];
  const photos = await photoMap(ids, where);
  return { id: album.id, state, photos, cover: coverOf(state, photos) };
}

export function coverOf(state: Pick<AlbumState, "coverPhotoId" | "blocks">, photos: PhotoMap): PublicPhoto | null {
  if (state.coverPhotoId && photos[state.coverPhotoId]) return photos[state.coverPhotoId];
  const first = photoIdsInOrder(state.blocks).find((id) => photos[id]);
  return first ? photos[first] : null;
}

export type AlbumCard = {
  id: string;
  slug: string;
  title: string;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  isPublished: boolean;
  showInAlbums: boolean;
  /** Password-protected; on the public site its cover isn't shown. */
  locked: boolean;
  photoCount: number;
  cover: PublicPhoto | null;
  /** Its pin on the Travel map, if it has one. */
  pin: { lat: number; lng: number } | null;
};

/**
 * Album cards with a cover photo each. `publishedOnly` for the public site; `albumsPage` for
 * the ones listed on the Albums page (and home and footer); `travel` for just the albums
 * pinned on the Travel map, most recent trip first.
 */
type AlbumCardOpts = {
  publishedOnly: boolean;
  take?: number;
  albumsPage?: boolean;
  travel?: boolean;
};

/**
 * Album cards, cached for the request: the footer and the Home/Albums pages ask for the
 * same list. (React's cache compares arguments by identity, so the options are passed
 * through as plain values.)
 */
export function getAlbumCards(opts: AlbumCardOpts): Promise<AlbumCard[]> {
  return albumCardsCached(opts.publishedOnly, opts.take, !!opts.albumsPage, !!opts.travel);
}

const albumCardsCached = cache(
  (publishedOnly: boolean, take: number | undefined, albumsPage: boolean, travel: boolean) =>
    loadAlbumCards({ publishedOnly, take, albumsPage, travel }),
);

async function loadAlbumCards(opts: AlbumCardOpts): Promise<AlbumCard[]> {
  const albums = await db.album.findMany({
    where: {
      ...(opts.publishedOnly ? { isPublished: true } : {}),
      ...(opts.albumsPage ? { showInAlbums: true } : {}),
      ...(opts.travel ? { mapLat: { not: null }, mapLng: { not: null } } : {}),
    },
    orderBy: opts.travel
      ? [{ startDate: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }]
      : [{ order: "asc" }, { createdAt: "desc" }],
    take: opts.take,
    include: {
      blocks: { where: { type: { in: ["PHOTO", "PHOTO_GROUP"] } }, orderBy: { order: "asc" } },
    },
  });

  // Look up one candidate cover per album in a single query (none for locked albums in public).
  const hideCover = (a: (typeof albums)[number]) => opts.publishedOnly && !!a.passwordHash;
  const candidates = albums
    .filter((a) => !hideCover(a))
    .map((a) => a.coverPhotoId ?? photoIdsInOrder(a.blocks.map(toAlbumBlock))[0])
    .filter(Boolean) as string[];
  const photos = await photoMap(candidates, opts.publishedOnly ? publicWhere : { status: "READY" });

  return albums.map((a) => {
    const blocks = a.blocks.map(toAlbumBlock);
    return {
      id: a.id,
      slug: a.slug,
      title: a.title,
      location: a.location,
      startDate: toDay(a.startDate),
      endDate: toDay(a.endDate),
      isPublished: a.isPublished,
      showInAlbums: a.showInAlbums,
      locked: !!a.passwordHash,
      photoCount: photoIdsInOrder(blocks).length,
      cover: hideCover(a) ? null : coverOf({ coverPhotoId: a.coverPhotoId, blocks }, photos),
      pin: a.mapLat !== null && a.mapLng !== null ? { lat: a.mapLat, lng: a.mapLng } : null,
    };
  });
}

export type PickerFilter = {
  from?: string;
  to?: string;
  tag?: string;
  /** Tag slug to leave out: photos with it are hidden. */
  notTag?: string;
  /** "yes": photos with a species; "no": photos without one. */
  wildlife?: "yes" | "no";
  /** "added": most recently uploaded first; otherwise newest taken first. */
  sort?: "added";
};

/** A picker photo also carries its upload time, for the "Recently added" sort. */
export type PickerPhoto = PublicPhoto & { createdAt: string };

/** Library photos for the editor's photo picker (READY only, newest first, optional filters). */
export async function getPickerPhotos(filter: PickerFilter): Promise<PickerPhoto[]> {
  const takenAt: Prisma.DateTimeFilter = {};
  if (filter.from) takenAt.gte = new Date(`${filter.from}T00:00:00.000Z`);
  if (filter.to) takenAt.lt = new Date(Date.parse(`${filter.to}T00:00:00.000Z`) + 86_400_000);
  const notTag = filter.notTag && filter.notTag !== filter.tag ? filter.notTag : undefined;
  const rows = await db.photo.findMany({
    where: {
      status: "READY",
      ...(filter.from || filter.to ? { takenAt } : {}),
      ...(filter.tag || notTag
        ? {
            tags: {
              ...(filter.tag && { some: { tag: { slug: filter.tag } } }),
              ...(notTag && { none: { tag: { slug: notTag } } }),
            },
          }
        : {}),
      ...(filter.wildlife === "yes" ? { species: { some: {} } } : filter.wildlife === "no" ? { species: { none: {} } } : {}),
    },
    select: { ...publicPhotoSelect, createdAt: true },
    orderBy: filter.sort === "added" ? [{ createdAt: "desc" }, { id: "asc" }] : [{ takenAt: "desc" }, { id: "asc" }],
    take: 2_000,
  });
  return rows
    .filter((r) => r.variants.length)
    .map((r) => ({ ...toPublicPhoto(r), createdAt: r.createdAt.toISOString() }));
}
