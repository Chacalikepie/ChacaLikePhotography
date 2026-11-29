import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const albums = await db.album.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } });
  return [
    { url: `${site}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/albums`, changeFrequency: "weekly" },
    { url: `${site}/timeline`, changeFrequency: "weekly" },
    ...albums.map((a) => ({ url: `${site}/albums/${a.slug}`, lastModified: a.updatedAt })),
  ];
}
