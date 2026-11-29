"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanTagName, cleanTagNames, tagSlug } from "./normalize";
import { getAllTags } from "./queries";

const photoIds = z.array(z.string().min(1)).min(1).max(5_000);
const names = z.array(z.string()).max(100);

function revalidateTagged() {
  revalidatePath("/admin/library");
  revalidatePath("/timeline");
  revalidatePath("/tags/[slug]", "page");
  revalidatePath("/photo/[id]", "page");
}

/** Find or create tags by name. "street" and "Street" are the same tag (matched by slug). */
async function upsertTags(rawNames: string[]) {
  const cleaned = cleanTagNames(rawNames);
  return Promise.all(
    cleaned.map((name) =>
      db.tag.upsert({ where: { slug: tagSlug(name) }, create: { name, slug: tagSlug(name) }, update: {}, select: { id: true } }),
    ),
  );
}

/** Tags with no photos left are removed, so the tag lists only show tags in use. */
async function deleteUnusedTags() {
  await db.tag.deleteMany({ where: { photos: { none: {} } } });
}

/** Replace a photo's tags (photo page). */
export async function setPhotoTags(photoId: string, tagNames: string[]) {
  await requireAdmin();
  const tags = await upsertTags(names.parse(tagNames));
  await db.$transaction([
    db.photoTag.deleteMany({ where: { photoId, tagId: { notIn: tags.map((t) => t.id) } } }),
    db.photoTag.createMany({ data: tags.map((t) => ({ photoId, tagId: t.id })), skipDuplicates: true }),
  ]);
  await deleteUnusedTags();
  revalidateTagged();
}

/** Add tags to many photos (library bulk action). */
export async function addTagsToPhotos(ids: string[], tagNames: string[]) {
  await requireAdmin();
  const list = photoIds.parse(ids);
  const tags = await upsertTags(names.parse(tagNames));
  await db.photoTag.createMany({
    data: list.flatMap((photoId) => tags.map((t) => ({ photoId, tagId: t.id }))),
    skipDuplicates: true,
  });
  revalidateTagged();
}

/** Remove one tag from many photos (library bulk action). */
export async function removeTagFromPhotos(ids: string[], tagId: string) {
  await requireAdmin();
  await db.photoTag.deleteMany({ where: { photoId: { in: photoIds.parse(ids) }, tagId } });
  await deleteUnusedTags();
  revalidateTagged();
}

export type RenameResult = { ok: true } | { ok: false; error: string };

/** Rename a tag. Renaming onto an existing tag's name merges the two. */
export async function renameTag(tagId: string, newName: string): Promise<RenameResult> {
  await requireAdmin();
  const name = cleanTagName(newName);
  const slug = tagSlug(name);
  if (!slug) return { ok: false, error: "Tag names need at least one letter or number" };

  const existing = await db.tag.findUnique({ where: { slug } });
  if (existing && existing.id !== tagId) {
    // Merge: move this tag's photos onto the existing tag, then drop this one.
    const rows = await db.photoTag.findMany({ where: { tagId }, select: { photoId: true } });
    await db.$transaction([
      db.photoTag.createMany({ data: rows.map((r) => ({ photoId: r.photoId, tagId: existing.id })), skipDuplicates: true }),
      db.tag.delete({ where: { id: tagId } }),
      db.tag.update({ where: { id: existing.id }, data: { name } }),
    ]);
  } else {
    await db.tag.update({ where: { id: tagId }, data: { name, slug } });
  }
  revalidateTagged();
  revalidatePath("/admin/tags");
  return { ok: true };
}

/** Delete a tag from every photo. The photos themselves are kept. */
export async function deleteTag(tagId: string) {
  await requireAdmin();
  await db.tag.delete({ where: { id: tagId } }).catch(() => null);
  revalidateTagged();
  revalidatePath("/admin/tags");
}

/** For the tag input's suggestions. */
export async function listTagsForAdmin() {
  await requireAdmin();
  return getAllTags();
}
