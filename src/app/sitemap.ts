import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { getPublicTags } from "@/lib/tags/queries";
import { getPublicSpeciesSlugs } from "@/lib/species/queries";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const [albums, tags, species] = await Promise.all([
    db.album.findMany({ where: { isPublished: true, passwordHash: null }, select: { slug: true, updatedAt: true } }),
    getPublicTags(),
    getPublicSpeciesSlugs(),
  ]);
  return [
    { url: `${site}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/albums`, changeFrequency: "weekly" },
    { url: `${site}/travel`, changeFrequency: "weekly" },
    { url: `${site}/about`, changeFrequency: "monthly" },
    { url: `${site}/favorites`, changeFrequency: "weekly" },
    { url: `${site}/timeline`, changeFrequency: "weekly" },
    { url: `${site}/wildlife`, changeFrequency: "weekly" },
    ...albums.map((a) => ({ url: `${site}/albums/${a.slug}`, lastModified: a.updatedAt })),
    ...species.map((slug) => ({ url: `${site}/wildlife/${encodeURIComponent(slug)}` })),
    ...tags.map((t) => ({ url: `${site}/tags/${encodeURIComponent(t.slug)}` })),
  ];
}
