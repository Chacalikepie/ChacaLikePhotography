import Link from "next/link";
import { db } from "@/lib/db";
import { groupByYearMonth } from "@/lib/photos/group";
import { getLibraryPhotos, getPhotoYears } from "@/lib/photos/queries";
import { getAllTags } from "@/lib/tags/queries";
import { AutoRefresh } from "./client";
import { LibraryGrid, type LibraryItem } from "./LibraryGrid";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; tag?: string }>;
}) {
  const { year: yearParam, tag } = await searchParams;
  const year = yearParam ? Number(yearParam) || undefined : undefined;
  const [photos, years, albums, processingCount, tags] = await Promise.all([
    getLibraryPhotos({ year, tag }),
    getPhotoYears(),
    db.album.findMany({ select: { id: true, title: true }, orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    // Counted across the whole library: until EXIF is read, a new photo sits under its
    // upload date, so it may be outside the year being viewed and move into it later.
    db.photo.count({ where: { status: { in: ["PENDING", "PROCESSING"] } } }),
    getAllTags(),
  ]);
  const items: LibraryItem[] = photos.map((p) => ({ ...p, takenAt: p.takenAt.toISOString() }));
  const groups = groupByYearMonth(items);
  const processing = processingCount > 0;
  const activeTag = tag ? tags.find((t) => t.slug === tag) : undefined;

  // Year and tag filters combine; each link keeps the other filter.
  const href = (p: { year?: number; tag?: string }) => {
    const q = new URLSearchParams();
    if (p.year) q.set("year", String(p.year));
    if (p.tag) q.set("tag", p.tag);
    const s = q.toString();
    return s ? `/admin/library?${s}` : "/admin/library";
  };

  return (
    <div className="space-y-6">
      <AutoRefresh active={processing} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Library</h1>
        <span className="text-sm text-neutral-400">
          {photos.length} photos{activeTag && <> tagged <span className="text-white">{activeTag.name}</span></>}
        </span>
        {processing && <span className="text-sm text-amber-400">Processing {processingCount}…</span>}
        <Link href="/admin/upload" className="ml-auto rounded bg-white px-3 py-1.5 text-sm font-medium text-black">
          Upload
        </Link>
      </div>

      {years.length > 1 && (
        <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter by year">
          <FilterLink href={href({ tag })} active={!year}>All years</FilterLink>
          {years.map((y) => (
            <FilterLink key={y.year} href={href({ year: y.year, tag })} active={year === y.year}>
              {y.year} <span className="opacity-60">{y.count}</span>
            </FilterLink>
          ))}
        </nav>
      )}

      {tags.length > 0 && (
        <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Filter by tag">
          <span className="text-neutral-500">Tags</span>
          <FilterLink href={href({ year })} active={!tag}>All</FilterLink>
          {tags.map((t) => (
            <FilterLink key={t.id} href={href({ year, tag: t.slug })} active={tag === t.slug}>
              {t.name} <span className="opacity-60">{t.count}</span>
            </FilterLink>
          ))}
          <Link href="/admin/tags" className="ml-1 text-neutral-500 underline hover:text-white">Manage</Link>
        </nav>
      )}

      {photos.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">
          {tag || year ? (
            <>No photos match. <Link href="/admin/library" className="text-white underline">Clear filters</Link>.</>
          ) : (
            <>No photos yet. <Link href="/admin/upload" className="text-white underline">Upload some</Link>.</>
          )}
        </p>
      ) : (
        <LibraryGrid groups={groups} albums={albums} tags={tags} />
      )}
    </div>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3 py-1 ${active ? "border-white bg-white text-black" : "border-neutral-700 hover:border-neutral-500"}`}
    >
      {children}
    </Link>
  );
}
