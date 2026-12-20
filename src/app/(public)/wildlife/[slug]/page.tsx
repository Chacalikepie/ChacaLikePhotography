import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/gallery/Gallery";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { Markdown } from "@/components/site/Markdown";
import { getPublicSpecies } from "@/lib/species/queries";
import { birdFamilyName } from "@/lib/species/families";
import { groupLabel } from "@/lib/species/taxonomy";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
// Rendered on first visit rather than at build time.
export const revalidate = 3600;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublicSpecies(decode((await params).slug));
  if (!data) return {};
  const og = data.plate.sources[Math.min(1, data.plate.sources.length - 1)];
  return {
    title: `${data.species.commonName} · ChacaLikePhotography`,
    description: data.species.blurb?.split(/\n\s*\n/)[0] ?? data.species.scientificName ?? undefined,
    openGraph: og ? { images: [{ url: og.src, width: og.width, height: og.height, alt: data.plate.alt }] } : undefined,
  };
}

/** One species: its plate photo, names, your write-up, and every photo of it. */
export default async function SpeciesPage({ params }: Props) {
  const data = await getPublicSpecies(decode((await params).slug));
  if (!data) notFound();
  const { species, photos, plate } = data;

  return (
    <div className="space-y-10">
      <Link href="/wildlife" className="inline-block text-sm text-neutral-500 hover:text-white">← Wildlife</Link>

      <div className="grid gap-6 md:grid-cols-[3fr_2fr] md:gap-10">
        <div className="overflow-hidden rounded-2xl bg-neutral-900 sm:rounded-lg">
          <PhotoImage photo={plate} sizes="(max-width: 768px) 100vw, 60vw" priority className="h-auto w-full" />
        </div>
        <div className="space-y-4">
          <div className="space-y-1">
            <p className="text-sm uppercase tracking-wider text-neutral-500">
              {[groupLabel(species.group), species.group === "BIRDS" ? birdFamilyName(species.family) : null].filter(Boolean).join(" · ")}
            </p>
            <h1 className="font-serif text-4xl font-medium leading-tight">{species.commonName}</h1>
            {species.scientificName && <p className="text-lg italic text-neutral-400">{species.scientificName}</p>}
          </div>
          <Markdown text={species.blurb} className="max-w-prose space-y-3 leading-relaxed text-neutral-300" />
          <p className="text-sm text-neutral-500">{photos.length} photo{photos.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      <Gallery sections={[{ key: "photos", photos }]} />
    </div>
  );
}
