import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { getPublicTags } from "@/lib/tags/queries";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const [albums, tags] = await Promise.all([
    db.album.findMany({ where: { isPublished: true, passwordHash: null }, select: { slug: true, updatedAt: true } }),
    getPublicTags(),
  ]);
  return [
    { url: `${site}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/albums`, changeFrequency: "weekly" },
    { url: `${site}/favorites`, changeFrequency: "weekly" },
    { url: `${site}/timeline`, changeFrequency: "weekly" },
    ...albums.map((a) => ({ url: `${site}/albums/${a.slug}`, lastModified: a.updatedAt })),
    ...tags.map((t) => ({ url: `${site}/tags/${encodeURIComponent(t.slug)}` })),
  ];
}
