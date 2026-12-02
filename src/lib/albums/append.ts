// Adding photos to albums from outside the album editor: the library's "Add to album" and
// albums that auto-add photos with certain tags. Callers check the admin session.
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { addPhotoBlocks } from "./blocks";
import { toAlbumBlock } from "./queries";

/** Photo ids sorted by capture date, oldest first, so trips read in the order they happened. */
export async function chronological(photoIds: string[]): Promise<string[]> {
  if (!photoIds.length) return [];
  const rows = await db.photo.findMany({
    where: { id: { in: photoIds } },
    select: { id: true },
    orderBy: [{ takenAt: "asc" }, { id: "asc" }],
  });
  return rows.map((r) => r.id);
}

/** Append photos that aren't in the album yet, oldest first. Null if the album is gone. */
export async function appendPhotosToAlbum(albumId: string, photoIds: string[]): Promise<{ added: number } | null> {
  const album = await db.album.findUnique({
    where: { id: albumId },
    include: { blocks: { orderBy: { order: "asc" } } },
  });
  if (!album) return null;

  const current = album.blocks.map(toAlbumBlock);
  const next = addPhotoBlocks(current, await chronological(photoIds), (album.layoutOptions as { gridColumns?: number })?.gridColumns);
  const added = next.slice(current.length);
  if (added.length) {
    await db.albumBlock.createMany({
      data: added.map((b, i) => ({
        id: b.id, albumId, order: current.length + i, type: b.type, photoId: b.photoId,
        data: b.data as Prisma.InputJsonObject, gridX: b.gridX, gridY: b.gridY, gridW: b.gridW, gridH: b.gridH,
      })),
    });
    revalidatePath(`/albums/${album.slug}`);
    revalidatePath("/albums");
  }
  return { added: added.length };
}

/**
 * After tags were added to photos: put each photo into every album that auto-adds one of its
 * new tags. Only newly added tags count, so re-saving a photo doesn't put back a photo you
 * took out of an album.
 */
export async function addToAutoAlbums(newTags: { photoId: string; tagId: string }[]) {
  if (!newTags.length) return;
  const rules = await db.albumAutoTag.findMany({
    where: { tagId: { in: [...new Set(newTags.map((t) => t.tagId))] } },
    select: { albumId: true, tagId: true },
  });
  const byAlbum = new Map<string, Set<string>>();
  for (const r of rules) {
    const photos = byAlbum.get(r.albumId) ?? new Set<string>();
    for (const t of newTags) if (t.tagId === r.tagId) photos.add(t.photoId);
    byAlbum.set(r.albumId, photos);
  }
  for (const [albumId, photos] of byAlbum) await appendPhotosToAlbum(albumId, [...photos]);
}
