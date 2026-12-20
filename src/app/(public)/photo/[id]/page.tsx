import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { formatCamera, formatSettings, formatTakenDate } from "@/lib/photos/format";
import { getPublicPhotoWithNeighbours } from "@/lib/photos/public";
import { getPhotoTags } from "@/lib/tags/queries";
import { getPhotoSpecies } from "@/lib/species/queries";
import { TagChips } from "@/components/tags/TagChips";
import { PhotoKeyboardNav } from "./PhotoKeyboardNav";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
// Rendered on first visit rather than at build time.
export const revalidate = 3600;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublicPhotoWithNeighbours((await params).id);
  if (!data) return {};
  const { photo } = data;
  const title = photo.title ?? formatTakenDate(photo.takenAt);
  const og = photo.sources[Math.min(1, photo.sources.length - 1)];
  return {
    title: `${title} · ChacaLikePhotography`,
    description: photo.caption ?? undefined,
    openGraph: og ? { images: [{ url: og.src, width: og.width, height: og.height, alt: photo.alt }] } : undefined,
  };
}

export default async function PhotoPage({ params }: Props) {
  const data = await getPublicPhotoWithNeighbours((await params).id);
  if (!data) notFound();
  const { photo, newerId, olderId } = data;
  // The photo is public, so its tags and species are too.
  const [tags, species] = await Promise.all([getPhotoTags(photo.id), getPhotoSpecies(photo.id)]);

  const camera = formatCamera(photo.exif);
  const settings = formatSettings(photo.exif);
  const details = [
    { label: "Taken", value: formatTakenDate(photo.takenAt, true) },
    { label: "Camera", value: camera },
    { label: "Lens", value: photo.exif.lens },
    { label: "Settings", value: settings },
  ].filter((d) => d.value);

  return (
    <div className="space-y-6">
      <PhotoKeyboardNav newerId={newerId} olderId={olderId} />

      <div className="flex justify-center bg-neutral-950">
        <PhotoImage
          photo={photo}
          sizes="(max-width: 1280px) 100vw, 1280px"
          priority
          className="max-h-[80vh] w-auto max-w-full object-contain"
        />
      </div>

      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          {photo.title && <h1 className="font-serif text-3xl font-medium">{photo.title}</h1>}
          {photo.caption && <p className="max-w-prose text-neutral-300">{photo.caption}</p>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {details.map((d) => (
              <div key={d.label} className="contents">
                <dt className="text-neutral-500">{d.label}</dt>
                <dd className="text-neutral-200">{d.value}</dd>
              </div>
            ))}
          </dl>
          {species.length > 0 && (
            <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm">
              {species.map((s) => (
                <Link key={s.id} href={`/wildlife/${encodeURIComponent(s.slug)}`} className="text-neutral-300 underline-offset-4 hover:text-white hover:underline">
                  {s.commonName}
                  {s.scientificName && <i className="ml-1.5 text-neutral-500">{s.scientificName}</i>} →
                </Link>
              ))}
            </p>
          )}
          {tags.length > 0 && <div className="pt-2"><TagChips tags={tags} showCounts={false} /></div>}
        </div>

        <nav className="flex shrink-0 gap-2 text-sm" aria-label="Photo navigation">
          <NavLink id={newerId} label="← Newer" />
          <Link href="/favorites" className="rounded border border-neutral-800 px-3 py-1.5 hover:border-neutral-600">Favorites</Link>
          <NavLink id={olderId} label="Older →" />
        </nav>
      </div>
    </div>
  );
}

function NavLink({ id, label }: { id: string | null; label: string }) {
  const cls = "rounded border border-neutral-800 px-3 py-1.5";
  return id ? (
    <Link href={`/photo/${id}`} className={`${cls} hover:border-neutral-600`}>{label}</Link>
  ) : (
    <span className={`${cls} cursor-default text-neutral-700`}>{label}</span>
  );
}
