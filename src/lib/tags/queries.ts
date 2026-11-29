import { db } from "@/lib/db";
import { publicWhere } from "@/lib/photos/public";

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
 * Tags visitors can see: only tags on at least one public, processed photo, counting only
 * those photos. A tag used only on hidden photos never appears on the site.
 */
export async function getPublicTags(): Promise<TagCount[]> {
  const tags = await db.tag.findMany({
    where: { photos: { some: { photo: publicWhere } } },
    select: { id: true, name: true, slug: true, _count: { select: { photos: { where: { photo: publicWhere } } } } },
    orderBy: { name: "asc" },
  });
  return tags.map((t) => ({ id: t.id, name: t.name, slug: t.slug, count: t._count.photos }));
}

export async function getTagBySlug(slug: string) {
  return db.tag.findUnique({ where: { slug }, select: { id: true, name: true, slug: true } });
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
