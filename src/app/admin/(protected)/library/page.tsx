import Link from "next/link";
import { db } from "@/lib/db";
import { groupByYearMonth } from "@/lib/photos/group";
import { getLibraryPhotos, getPhotoYears } from "@/lib/photos/queries";
import { AutoRefresh } from "./client";
import { LibraryGrid, type LibraryItem } from "./LibraryGrid";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year: yearParam } = await searchParams;
  const year = yearParam ? Number(yearParam) || undefined : undefined;
  const [photos, years, albums, processingCount] = await Promise.all([
    getLibraryPhotos({ year }),
    getPhotoYears(),
    db.album.findMany({ select: { id: true, title: true }, orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    // Counted across the whole library: until EXIF is read, a new photo sits under its
    // upload date, so it may be outside the year being viewed and move into it later.
    db.photo.count({ where: { status: { in: ["PENDING", "PROCESSING"] } } }),
  ]);
  const items: LibraryItem[] = photos.map((p) => ({ ...p, takenAt: p.takenAt.toISOString() }));
  const groups = groupByYearMonth(items);
  const processing = processingCount > 0;

  return (
    <div className="space-y-6">
      <AutoRefresh active={processing} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Library</h1>
        <span className="text-sm text-neutral-400">{photos.length} photos</span>
        {processing && <span className="text-sm text-amber-400">Processing {processingCount}…</span>}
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

      {photos.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">
          No photos yet. <Link href="/admin/upload" className="text-white underline">Upload some</Link>.
        </p>
      ) : (
        <LibraryGrid groups={groups} albums={albums} />
      )}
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
