import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery, type GallerySection } from "@/components/gallery/Gallery";
import { TagChips } from "@/components/tags/TagChips";
import { groupByYearMonth } from "@/lib/photos/group";
import { getPublicPhotos } from "@/lib/photos/public";
import { getPublicTags, getTagBySlug } from "@/lib/tags/queries";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tag = await getTagBySlug(decode((await params).slug));
  return tag ? { title: `#${tag.name} · ChacaLikesPhotography` } : {};
}

/** Every public photo with this tag, grouped by month. */
export default async function TagPage({ params }: Props) {
  const slug = decode((await params).slug);
  const tag = await getTagBySlug(slug);
  if (!tag) notFound();
  const [photos, tags] = await Promise.all([getPublicPhotos({ tag: slug }), getPublicTags()]);
  // A tag that's only on hidden photos doesn't exist as far as visitors are concerned.
  if (!photos.length) notFound();

  const sections: GallerySection[] = groupByYearMonth(photos).flatMap((y) =>
    y.months.map((m) => ({ key: m.key, label: m.label, sublabel: `${m.photos.length}`, photos: m.photos })),
  );

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/timeline" className="text-sm text-neutral-500 hover:text-white">← Timeline</Link>
        <h1 className="text-3xl font-semibold tracking-tight">
          #{tag.name} <span className="text-lg font-normal text-neutral-500">{photos.length} photo{photos.length === 1 ? "" : "s"}</span>
        </h1>
      </div>
      <TagChips tags={tags} active={slug} label="Other tags" />
      <Gallery sections={sections} />
    </div>
  );
}
