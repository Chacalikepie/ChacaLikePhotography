import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { getPublicTags } from "@/lib/tags/queries";
import { getPublicSpeciesSlugs } from "@/lib/species/queries";
import { getPublicPostSlugs } from "@/lib/journal/queries";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const [albums, tags, species, posts] = await Promise.all([
    db.album.findMany({ where: { isPublished: true, passwordHash: null }, select: { slug: true, updatedAt: true } }),
    getPublicTags(),
    getPublicSpeciesSlugs(),
    getPublicPostSlugs(),
  ]);
  return [
    { url: `${site}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/albums`, changeFrequency: "weekly" },
    { url: `${site}/travel`, changeFrequency: "weekly" },
    { url: `${site}/about`, changeFrequency: "monthly" },
    { url: `${site}/favorites`, changeFrequency: "weekly" },
    { url: `${site}/wildlife`, changeFrequency: "weekly" },
    { url: `${site}/journal`, changeFrequency: "weekly" },
    ...albums.map((a) => ({ url: `${site}/albums/${a.slug}`, lastModified: a.updatedAt })),
    ...posts.map((p) => ({ url: `${site}/journal/${encodeURIComponent(p.slug)}`, lastModified: p.updatedAt })),
    ...species.map((slug) => ({ url: `${site}/wildlife/${encodeURIComponent(slug)}` })),
    ...tags.map((t) => ({ url: `${site}/tags/${encodeURIComponent(t.slug)}` })),
  ];
}
