import { db } from "@/lib/db";
import { scopeWhere } from "@/lib/photos/public";

export type TagCount = { id: string; name: string; slug: string; count: number };

/** Every tag with how many photos have it (admin). */
export async function getAllTags(): Promise<TagCount[]> {
  const tags = await db.tag.findMany({
    select: { id: true, name: true, slug: true, _count: { select: { photos: true } } },
    orderBy: { name: "asc" },
  });
  return tags.map((t) => ({ id: t.id, name: t.name, slug: t.slug, count: t._count.photos }));
}

/**
 * Tags visitors can see: only tags on at least one favorite (tag pages show favorites),
 * counting only those. A tag used only on other photos never appears on the site.
 */
export async function getPublicTags(): Promise<TagCount[]> {
  const favorites = await scopeWhere("favorites");
  const tags = await db.tag.findMany({
    where: { photos: { some: { photo: favorites } } },
    select: { id: true, name: true, slug: true, _count: { select: { photos: { where: { photo: favorites } } } } },
    orderBy: { name: "asc" },
  });
  return tags.map((t) => ({ id: t.id, name: t.name, slug: t.slug, count: t._count.photos }));
}

export async function getTagBySlug(slug: string) {
  return db.tag.findUnique({ where: { slug }, select: { id: true, name: true, slug: true } });
}

/** Tag names on each of several photos, in one query (photo id → names, A–Z). */
export async function getTagNamesFor(photoIds: string[]): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = Object.fromEntries(photoIds.map((id) => [id, []]));
  if (!photoIds.length) return out;
  const rows = await db.photoTag.findMany({
    where: { photoId: { in: photoIds } },
    select: { photoId: true, tag: { select: { name: true } } },
    orderBy: { tag: { name: "asc" } },
  });
  for (const r of rows) out[r.photoId].push(r.tag.name);
  return out;
}

/** Tags on one photo, optionally only if the photo is public. */
export async function getPhotoTags(photoId: string) {
  const rows = await db.photoTag.findMany({
    where: { photoId },
    select: { tag: { select: { id: true, name: true, slug: true } } },
    orderBy: { tag: { name: "asc" } },
  });
  return rows.map((r) => r.tag);
}
