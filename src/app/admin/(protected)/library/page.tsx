import Link from "next/link";
import { groupByYearMonth } from "@/lib/photos/group";
import { getLibraryPhotos, getPhotoYears, type LibraryPhoto } from "@/lib/photos/queries";
import { AutoRefresh, RetryButton } from "./client";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year: yearParam } = await searchParams;
  const year = yearParam ? Number(yearParam) || undefined : undefined;
  const [photos, years] = await Promise.all([getLibraryPhotos({ year }), getPhotoYears()]);
  const groups = groupByYearMonth(photos);
  const processing = photos.some((p) => p.status === "PENDING" || p.status === "PROCESSING");

  return (
    <div className="space-y-6">
      <AutoRefresh active={processing} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Library</h1>
        <span className="text-sm text-neutral-400">{photos.length} photos</span>
        {processing && <span className="text-sm text-amber-400">Processing…</span>}
        <Link href="/admin/upload" className="ml-auto rounded bg-white px-3 py-1.5 text-sm font-medium text-black">
          Upload
        </Link>
      </div>

      {years.length > 1 && (
        <nav className="flex flex-wrap gap-2 text-sm">
          <YearLink href="/admin/library" active={!year}>All</YearLink>
          {years.map((y) => (
            <YearLink key={y.year} href={`/admin/library?year=${y.year}`} active={year === y.year}>
              {y.year} <span className="text-neutral-500">{y.count}</span>
            </YearLink>
          ))}
        </nav>
      )}

      {photos.length === 0 && (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">
          No photos yet. <Link href="/admin/upload" className="text-white underline">Upload some</Link>.
        </p>
      )}

      {groups.map((y) => (
        <section key={y.year} className="space-y-6">
          <h2 className="sticky top-0 z-10 bg-neutral-950/90 py-2 text-xl font-semibold backdrop-blur">
            {y.year} <span className="text-sm font-normal text-neutral-500">{y.count} photos</span>
          </h2>
          {y.months.map((m) => (
            <div key={m.key} className="space-y-2">
              <h3 className="text-sm font-medium text-neutral-400">
                {m.label} · {m.photos.length}
              </h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2">
                {m.photos.map((p) => <Tile key={p.id} photo={p} />)}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function YearLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={`rounded-full border px-3 py-1 ${active ? "border-white bg-white text-black" : "border-neutral-700 hover:border-neutral-500"}`}>
      {children}
    </Link>
  );
}

function Tile({ photo }: { photo: LibraryPhoto }) {
  const date = photo.takenAt.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <figure className="group relative aspect-square overflow-hidden rounded-lg bg-neutral-900" title={photo.originalFilename}>
      {photo.thumbUrl ? (
        // Plain <img>: variants are already resized; the PhotoImage component arrives in phase 3.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo.thumbUrl} alt={photo.originalFilename} loading="lazy"
          className="h-full w-full object-cover"
          style={photo.placeholder ? { backgroundImage: `url(${photo.placeholder})`, backgroundSize: "cover" } : undefined}
        />
      ) : (
        <div className="flex h-full items-center justify-center p-2 text-center text-xs text-neutral-500">
          {photo.status === "FAILED" ? "Processing failed" : "Processing…"}
        </div>
      )}
      <figcaption className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1 pt-4 text-[11px] text-neutral-200 opacity-0 transition group-hover:opacity-100">
        <span>{date}</span>
        {photo.takenAtSource !== "EXIF" && (
          <span className="rounded bg-neutral-700 px-1" title="No capture date in the photo's metadata, so the file date was used">
            {photo.takenAtSource === "FILE" ? "file date" : "upload date"}
          </span>
        )}
      </figcaption>
      {photo.status === "FAILED" && (
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 bg-red-950/90 px-2 py-1 text-[11px]">
          <span className="truncate text-red-200" title={photo.error ?? undefined}>Failed</span>
          <RetryButton photoId={photo.id} />
        </div>
      )}
    </figure>
  );
}
