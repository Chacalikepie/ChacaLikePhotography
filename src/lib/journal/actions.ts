"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { postSlug } from "./body";
import { getPreviewPhotos } from "./queries";

function revalidateJournal() {
  revalidatePath("/journal", "layout");
  revalidatePath("/admin/journal", "layout");
  revalidatePath("/sitemap.xml");
}

/** Today's date as the post date: midnight UTC of the local calendar day (dates show in UTC). */
function today() {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

/** A slug no other post has: "marsh-morning", else "marsh-morning-2", "-3"… */
async function uniqueSlug(wanted: string, exceptId?: string) {
  const base = postSlug(wanted) || "post";
  for (let i = 1; i < 200; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const taken = await db.post.findUnique({ where: { slug }, select: { id: true } });
    if (!taken || taken.id === exceptId) return slug;
  }
  throw new Error("Couldn't find a free URL for this post");
}

/** Start a new draft and open it in the editor. */
export async function createPost() {
  await requireAdmin();
  const post = await db.post.create({
    data: { title: "Untitled post", slug: await uniqueSlug("Untitled post"), publishedAt: today() },
    select: { id: true },
  });
  revalidateJournal();
  redirect(`/admin/journal/${post.id}`);
}

const postSchema = z.object({
  title: z.string().trim().min(1, "Every post needs a title").max(200),
  slug: z.string().max(200),
  summary: z.string().max(1_000),
  body: z.string().max(200_000),
  categoryId: z.string().nullable(),
  coverPhotoId: z.string().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
});

export type PostValues = z.infer<typeof postSchema>;
export type PostSaveResult = { ok: true; savedAt: string; slug: string } | { ok: false; error: string };

/** Save a post (the editor autosaves). The URL is made unique; the saved one is returned. */
export async function updatePost(id: string, input: PostValues): Promise<PostSaveResult> {
  await requireAdmin();
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Couldn't save" };
  const v = parsed.data;
  const current = await db.post.findUnique({ where: { id }, select: { slug: true } });
  if (!current) return { ok: false, error: "This post no longer exists" };
  const wanted = postSlug(v.slug) || postSlug(v.title);
  const slug = wanted === current.slug ? current.slug : await uniqueSlug(wanted || "post", id);
  const [y, m, d] = v.date.split("-").map(Number);
  const updated = await db.post.update({
    where: { id },
    data: {
      title: v.title,
      slug,
      summary: v.summary.trim() || null,
      body: v.body,
      categoryId: v.categoryId && (await db.postCategory.findUnique({ where: { id: v.categoryId }, select: { id: true } })) ? v.categoryId : null,
      coverPhotoId: v.coverPhotoId && (await db.photo.findUnique({ where: { id: v.coverPhotoId }, select: { id: true } })) ? v.coverPhotoId : null,
      publishedAt: new Date(Date.UTC(y, m - 1, d)),
    },
    select: { updatedAt: true, slug: true },
  });
  revalidateJournal();
  return { ok: true, savedAt: updated.updatedAt.toISOString(), slug: updated.slug };
}

/** Publish or unpublish. Publishing a draft still dated the day it was started moves it to today. */
export async function setPostPublished(id: string, isPublished: boolean) {
  await requireAdmin();
  const post = await db.post.findUnique({ where: { id }, select: { publishedAt: true, createdAt: true } });
  if (!post) throw new Error("This post no longer exists");
  const started = new Date(Date.UTC(post.createdAt.getFullYear(), post.createdAt.getMonth(), post.createdAt.getDate()));
  const untouched = post.publishedAt.getTime() === started.getTime();
  await db.post.update({
    where: { id },
    data: { isPublished, ...(isPublished && untouched ? { publishedAt: today() } : {}) },
  });
  revalidateJournal();
}

export async function deletePost(id: string) {
  await requireAdmin();
  await db.post.delete({ where: { id } }).catch(() => null);
  revalidateJournal();
}

/** Photos for the editor's preview (any processed photo), and which ones visitors won't see. */
export async function loadPreviewPhotos(ids: string[]) {
  await requireAdmin();
  return getPreviewPhotos(z.array(z.string().min(1).max(64)).max(500).parse(ids));
}

// ---------- Categories ----------

const categoryName = z.string().trim().min(1, "Give the category a name").max(60);

async function uniqueCategorySlug(name: string, exceptId?: string) {
  const base = postSlug(name) || "category";
  for (let i = 1; i < 200; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const taken = await db.postCategory.findUnique({ where: { slug }, select: { id: true } });
    if (!taken || taken.id === exceptId) return slug;
  }
  throw new Error("Couldn't find a free URL for this category");
}

export type CategoryResult = { ok: true } | { ok: false; error: string };

export async function createCategory(name: string): Promise<CategoryResult> {
  await requireAdmin();
  const parsed = categoryName.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const last = await db.postCategory.findFirst({ orderBy: { order: "desc" }, select: { order: true } });
  await db.postCategory.create({ data: { name: parsed.data, slug: await uniqueCategorySlug(parsed.data), order: (last?.order ?? -1) + 1 } });
  revalidateJournal();
  return { ok: true };
}

/** Rename a category; its filter URL on the Journal page follows the new name. */
export async function renameCategory(id: string, name: string): Promise<CategoryResult> {
  await requireAdmin();
  const parsed = categoryName.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  await db.postCategory.update({ where: { id }, data: { name: parsed.data, slug: await uniqueCategorySlug(parsed.data, id) } });
  revalidateJournal();
  return { ok: true };
}

/** Delete a category. Its posts are kept, with no category. */
export async function deleteCategory(id: string) {
  await requireAdmin();
  await db.postCategory.delete({ where: { id } }).catch(() => null);
  revalidateJournal();
}

/** Move a category one place up (-1) or down (+1) in the list. */
export async function moveCategory(id: string, by: -1 | 1) {
  await requireAdmin();
  const list = await db.postCategory.findMany({ select: { id: true }, orderBy: [{ order: "asc" }, { name: "asc" }] });
  const i = list.findIndex((c) => c.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((c, order) => db.postCategory.update({ where: { id: c.id }, data: { order } })));
  revalidateJournal();
}
