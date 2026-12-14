import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { publicPhotoSelect, scopeWhere, toPublicPhoto } from "@/lib/photos/public";
import type { PublicPhoto } from "@/lib/photos/types";
import { publicUrl } from "@/lib/s3";
import { embeddedIds, excerpt } from "./body";

export type PostCategoryRef = { name: string; slug: string };

export type PostCard = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  category: PostCategoryRef | null;
  cover: PublicPhoto | null;
};

const published = { isPublished: true } satisfies Prisma.PostWhereInput;
// Newest first; posts on the same day by when they were written.
const newestFirst = [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }] satisfies Prisma.PostOrderByWithRelationInput[];

/** Photos visitors can see (public, processed, not in a locked album), by id. */
async function visiblePhotos(ids: string[]): Promise<Map<string, PublicPhoto>> {
  if (!ids.length) return new Map();
  const rows = await db.photo.findMany({ where: { AND: [await scopeWhere("any"), { id: { in: ids } }] }, select: publicPhotoSelect });
  return new Map(rows.filter((r) => r.variants.length).map((r) => [r.id, toPublicPhoto(r)]));
}

/** A post's cover: the one chosen, else the first photo in it that visitors can see. */
const coverOf = (p: { coverPhotoId: string | null; body: string }, photos: Map<string, PublicPhoto>) =>
  (p.coverPhotoId && photos.get(p.coverPhotoId)) || embeddedIds(p.body).map((id) => photos.get(id)).find(Boolean) || null;

/** Published posts for the Journal page, newest first, optionally in one category. */
export async function getPublicPosts(categorySlug?: string): Promise<PostCard[]> {
  const rows = await db.post.findMany({
    where: { ...published, ...(categorySlug ? { category: { slug: categorySlug } } : {}) },
    select: { id: true, slug: true, title: true, summary: true, body: true, publishedAt: true, coverPhotoId: true, category: { select: { name: true, slug: true } } },
    orderBy: newestFirst,
  });
  const photos = await visiblePhotos(rows.flatMap((r) => [r.coverPhotoId, ...embeddedIds(r.body)].filter((x): x is string => !!x)));
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    summary: r.summary?.trim() || excerpt(r.body),
    publishedAt: r.publishedAt.toISOString(),
    category: r.category,
    cover: coverOf(r, photos),
  }));
}

/** Categories with at least one published post, in the admin's order (filter chips). */
export async function getPublicCategories() {
  const rows = await db.postCategory.findMany({
    where: { posts: { some: published } },
    select: { name: true, slug: true, _count: { select: { posts: { where: published } } } },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  });
  return rows.map(({ _count, ...c }) => ({ ...c, count: _count.posts }));
}

/** One published post with the photos it shows, and its newer and older neighbours. Null if none. */
export async function getPublicPost(slug: string) {
  const post = await db.post.findFirst({
    where: { ...published, slug },
    select: { id: true, slug: true, title: true, summary: true, body: true, publishedAt: true, createdAt: true, coverPhotoId: true, category: { select: { name: true, slug: true } } },
  });
  if (!post) return null;
  const photos = await visiblePhotos([post.coverPhotoId, ...embeddedIds(post.body)].filter((x): x is string => !!x));
  const same = { publishedAt: post.publishedAt };
  const [newer, older] = await Promise.all([
    db.post.findFirst({
      where: { ...published, OR: [{ publishedAt: { gt: post.publishedAt } }, { ...same, createdAt: { gt: post.createdAt } }] },
      orderBy: [{ publishedAt: "asc" }, { createdAt: "asc" }],
      select: { slug: true, title: true },
    }),
    db.post.findFirst({
      where: { ...published, OR: [{ publishedAt: { lt: post.publishedAt } }, { ...same, createdAt: { lt: post.createdAt } }] },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: { slug: true, title: true },
    }),
  ]);
  return {
    post: { ...post, publishedAt: post.publishedAt.toISOString() },
    // Only the chosen cover goes at the top; a post without one starts with its text.
    cover: (post.coverPhotoId && photos.get(post.coverPhotoId)) || null,
    photos: Object.fromEntries(photos),
    newer,
    older,
  };
}

/** Published posts for the sitemap. */
export async function getPublicPostSlugs() {
  return db.post.findMany({ where: published, select: { slug: true, updatedAt: true }, orderBy: newestFirst });
}

// ---------- Admin ----------

/** Every post, drafts too, newest first (admin list). */
export async function getAdminPosts() {
  const rows = await db.post.findMany({
    select: {
      id: true, slug: true, title: true, isPublished: true, publishedAt: true, updatedAt: true, body: true,
      category: { select: { name: true } },
      coverPhoto: { select: { variants: { where: { size: "thumb", format: "webp" }, select: { key: true } } } },
    },
    orderBy: newestFirst,
  });
  return rows.map(({ coverPhoto, body, ...p }) => ({
    ...p,
    publishedAt: p.publishedAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    words: body.split(/\s+/).filter((w) => w && !/^\[\[|\]\]$/.test(w)).length,
    thumbUrl: coverPhoto?.variants[0] ? publicUrl(coverPhoto.variants[0].key) : null,
  }));
}

/** One post for the editor, with every photo it uses (public or not) for the preview. */
export async function getAdminPost(id: string) {
  const post = await db.post.findUnique({ where: { id } });
  if (!post) return null;
  const photos = await getPreviewPhotos([post.coverPhotoId, ...embeddedIds(post.body)].filter((x): x is string => !!x));
  return { post, ...photos };
}

/**
 * Photos for the editor's preview, public or not, and which of them visitors won't see
 * (hidden, or in a locked album), so the preview can say so.
 */
export async function getPreviewPhotos(ids: string[]): Promise<{ photos: Record<string, PublicPhoto>; hidden: string[] }> {
  if (!ids.length) return { photos: {}, hidden: [] };
  const [rows, visible] = await Promise.all([
    db.photo.findMany({ where: { id: { in: ids }, status: "READY" }, select: publicPhotoSelect }),
    visiblePhotos(ids),
  ]);
  const photos = rows.filter((r) => r.variants.length).map(toPublicPhoto);
  return { photos: Object.fromEntries(photos.map((p) => [p.id, p])), hidden: photos.filter((p) => !visible.has(p.id)).map((p) => p.id) };
}

/** Every category with how many posts it has (admin). */
export async function getAdminCategories() {
  const rows = await db.postCategory.findMany({
    select: { id: true, name: true, slug: true, _count: { select: { posts: true } } },
    orderBy: [{ order: "asc" }, { name: "asc" }],
  });
  return rows.map(({ _count, ...c }) => ({ ...c, count: _count.posts }));
}

export type AdminCategory = Awaited<ReturnType<typeof getAdminCategories>>[number];
