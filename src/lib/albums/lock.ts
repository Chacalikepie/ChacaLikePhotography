import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Password-protected albums. Entering the right password sets a cookie holding an HMAC of
 * the album id, keyed by the album's password hash: it can't be forged without the hash
 * (which never leaves the database), needs no extra secret on the server, and stops working
 * as soon as the password is changed or removed.
 */
export const albumCookieName = (albumId: string) => `album-${albumId}`;

export function albumAccessToken(albumId: string, passwordHash: string): string {
  return createHmac("sha256", passwordHash).update(albumId).digest("base64url");
}

export function isValidAccessToken(albumId: string, passwordHash: string, token: string | undefined): boolean {
  if (!token) return false;
  const want = Buffer.from(albumAccessToken(albumId, passwordHash));
  const got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Whether this visitor may see the album: it has no password, or they've entered it. */
export async function canViewAlbum(album: { id: string; passwordHash: string | null }): Promise<boolean> {
  if (!album.passwordHash) return true;
  const token = (await cookies()).get(albumCookieName(album.id))?.value;
  return isValidAccessToken(album.id, album.passwordHash, token);
}

/** Every photo id used anywhere in the given albums' blocks, plus their covers. */
export function photoIdsOfAlbums(
  albums: { coverPhotoId: string | null; blocks: { photoId: string | null; data: unknown }[] }[],
): string[] {
  const ids = new Set<string>();
  for (const a of albums) {
    if (a.coverPhotoId) ids.add(a.coverPhotoId);
    for (const b of a.blocks) {
      if (b.photoId) ids.add(b.photoId);
      const d = (b.data ?? {}) as { photoIds?: unknown; cells?: { photoId?: unknown }[] };
      if (Array.isArray(d.photoIds)) d.photoIds.forEach((id) => typeof id === "string" && ids.add(id));
      if (Array.isArray(d.cells)) d.cells.forEach((c) => typeof c?.photoId === "string" && ids.add(c.photoId));
    }
  }
  return [...ids];
}
