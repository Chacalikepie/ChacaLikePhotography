// Tag helpers that touch the database, shared by tag and album actions. Callers check the admin session.
import { db } from "@/lib/db";
import { cleanTagNames, tagSlug } from "./normalize";

/** Find or create tags by name. "street" and "Street" are the same tag (matched by slug). */
export async function upsertTags(rawNames: string[]) {
  const cleaned = cleanTagNames(rawNames);
  return Promise.all(
    cleaned.map((name) =>
      db.tag.upsert({ where: { slug: tagSlug(name) }, create: { name, slug: tagSlug(name) }, update: {}, select: { id: true, name: true } }),
    ),
  );
}

/**
 * Tags with no photos left are removed, so the tag lists only show tags in use. A tag an
 * album auto-adds by is kept, even before any photo has it.
 */
export async function deleteUnusedTags() {
  await db.tag.deleteMany({ where: { photos: { none: {} }, autoAlbums: { none: {} } } });
}
