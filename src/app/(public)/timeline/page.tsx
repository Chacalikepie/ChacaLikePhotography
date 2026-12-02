import type { Metadata } from "next";
import Link from "next/link";
import { Gallery, type GallerySection } from "@/components/gallery/Gallery";
import { groupByYearMonth } from "@/lib/photos/group";
import { getPublicPhotos, getPublicYears } from "@/lib/photos/public";
import { getPublicTags } from "@/lib/tags/queries";
import { TagChips } from "@/components/tags/TagChips";
import { Eyebrow } from "@/components/site/Eyebrow";
import { CHIP_OFF, CHIP_ON } from "@/components/site/tones";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Timeline · ChacaLikePhotography" };

/** Favorites (★ in the admin) by month, one year at a time. */
export default async function TimelinePage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const [years, tags] = await Promise.all([getPublicYears(), getPublicTags()]);
  const { year: yearParam } = await searchParams;
  // Default to the most recent year so the page stays light as the library grows.
  const year = Number(yearParam) || years[0]?.year;
  const photos = year ? await getPublicPhotos({ year }) : [];

  const sections: GallerySection[] = groupByYearMonth(photos).flatMap((y) =>
    y.months.map((m) => ({
      key: m.key,
      label: m.label,
      sublabel: `${m.photos.length} photo${m.photos.length === 1 ? "" : "s"}`,
      photos: m.photos,
    })),
  );

  return (
    <div className="space-y-8">
      <div>
        <Eyebrow>Every photo, by date</Eyebrow>
        <div className="flex flex-wrap items-baseline gap-4">
        <h1 className="font-serif text-4xl font-light tracking-tight sm:text-5xl">Timeline</h1>
        {year && <span className="text-neutral-500">{year}</span>}
        </div>
      </div>

      {years.length > 1 && (
        <nav className="flex flex-wrap gap-2 text-sm" aria-label="Years">
          {years.map((y) => (
            <Link
              key={y.year}
              href={`/timeline?year=${y.year}`}
              aria-current={y.year === year ? "page" : undefined}
              className={`rounded-full border px-3 py-1 ${
                y.year === year ? CHIP_ON : CHIP_OFF
              }`}
            >
              {y.year}
            </Link>
          ))}
        </nav>
      )}

      <TagChips tags={tags} label="Tags" />

      {sections.length ? (
        <Gallery sections={sections} />
      ) : (
        <p className="py-16 text-center text-neutral-500">No favorites yet.</p>
      )}
    </div>
  );
}
