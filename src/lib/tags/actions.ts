"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { addToAutoAlbums } from "@/lib/albums/append";
import { cleanTagName, tagSlug } from "./normalize";
import { getAllTags } from "./queries";
import { deleteUnusedTags, upsertTags } from "./upsert";

const photoIds = z.array(z.string().min(1)).min(1).max(5_000);
const names = z.array(z.string()).max(100);

function revalidateTagged() {
  revalidatePath("/admin/library");
  revalidatePath("/tags/[slug]", "page");
  revalidatePath("/favorites");
  revalidatePath("/photo/[id]", "page");
}

/** Which of these (photo, tag) pairs aren't on the photos yet. */
async function missingPairs(photoIdList: string[], tagIds: string[]) {
  const have = await db.photoTag.findMany({ where: { photoId: { in: photoIdList }, tagId: { in: tagIds } }, select: { photoId: true, tagId: true } });
  const key = (p: string, t: string) => `${p} ${t}`;
  const existing = new Set(have.map((h) => key(h.photoId, h.tagId)));
  return photoIdList.flatMap((photoId) => tagIds.filter((tagId) => !existing.has(key(photoId, tagId))).map((tagId) => ({ photoId, tagId })));
}

/** Replace a photo's tags (photo page). */
export async function setPhotoTags(photoId: string, tagNames: string[]) {
  await requireAdmin();
  const tags = await upsertTags(names.parse(tagNames));
  const added = await missingPairs([photoId], tags.map((t) => t.id));
  await db.$transaction([
    db.photoTag.deleteMany({ where: { photoId, tagId: { notIn: tags.map((t) => t.id) } } }),
    db.photoTag.createMany({ data: tags.map((t) => ({ photoId, tagId: t.id })), skipDuplicates: true }),
  ]);
  await addToAutoAlbums(added);
  await deleteUnusedTags();
  revalidateTagged();
}

/** Add tags to many photos (library bulk action). */
export async function addTagsToPhotos(ids: string[], tagNames: string[]) {
  await requireAdmin();
  const list = photoIds.parse(ids);
  const tags = await upsertTags(names.parse(tagNames));
  const added = await missingPairs(list, tags.map((t) => t.id));
  await db.photoTag.createMany({ data: added, skipDuplicates: true });
  await addToAutoAlbums(added);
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
    // Merge: move this tag's photos (and albums that auto-add it) onto the existing tag, then drop this one.
    const rows = await db.photoTag.findMany({ where: { tagId }, select: { photoId: true } });
    const rules = await db.albumAutoTag.findMany({ where: { tagId }, select: { albumId: true } });
    const added = await missingPairs(rows.map((r) => r.photoId), [existing.id]);
    await db.$transaction([
      db.photoTag.createMany({ data: added, skipDuplicates: true }),
      db.albumAutoTag.createMany({ data: rules.map((r) => ({ albumId: r.albumId, tagId: existing.id })), skipDuplicates: true }),
      db.tag.delete({ where: { id: tagId } }),
      db.tag.update({ where: { id: existing.id }, data: { name } }),
    ]);
    await addToAutoAlbums(added);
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
