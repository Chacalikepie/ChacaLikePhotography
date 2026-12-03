import Link from "next/link";
import { db } from "@/lib/db";
import { groupByAddedDay, groupByYearMonth } from "@/lib/photos/group";
import { getLibraryPhotos, getPhotoYears } from "@/lib/photos/queries";
import { getAllTags } from "@/lib/tags/queries";
import { AutoRefresh } from "./client";
import { LibraryGrid, type LibraryItem } from "./LibraryGrid";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; tag?: string; not?: string; wildlife?: string; species?: string; sort?: string }>;
}) {
  const { year: yearParam, tag, not: notParam, wildlife: wildlifeParam, species, sort: sortParam } = await searchParams;
  const sort = sortParam === "added" ? "added" : undefined;
  const year = yearParam ? Number(yearParam) || undefined : undefined;
  // Excluded tags: comma-separated slugs. A tag can't be both shown and excluded.
  const not = [...new Set((notParam ?? "").split(",").filter((s) => s && s !== tag))];
  const wildlife = wildlifeParam === "yes" || wildlifeParam === "no" ? wildlifeParam : undefined;
  const [photos, years, albums, processingCount, tags, wildlifeCount, activeSpecies] = await Promise.all([
    getLibraryPhotos({ year, tag, excludeTags: not, wildlife, species, sort }),
    getPhotoYears(),
    db.album.findMany({ select: { id: true, title: true }, orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    // Counted across the whole library: until EXIF is read, a new photo sits under its
    // upload date, so it may be outside the year being viewed and move into it later.
    db.photo.count({ where: { status: { in: ["PENDING", "PROCESSING"] } } }),
    getAllTags(),
    db.photo.count({ where: { species: { some: {} } } }),
    species ? db.species.findUnique({ where: { slug: species }, select: { id: true, commonName: true } }) : null,
  ]);
  const items: LibraryItem[] = photos.map((p) => ({ ...p, takenAt: p.takenAt.toISOString(), createdAt: p.createdAt.toISOString() }));
  const groups = sort === "added" ? groupByAddedDay(items) : groupByYearMonth(items);
  const processing = processingCount > 0;
  const activeTag = tag ? tags.find((t) => t.slug === tag) : undefined;
  const excludedTags = tags.filter((t) => not.includes(t.slug));

  // Filters combine; each link keeps the others (a species implies wildlife).
  type Filters = { year?: number; tag?: string; not?: string[]; wildlife?: "yes" | "no"; species?: string; sort?: "added" };
  const current: Filters = { year, tag, not, wildlife, species, sort };
  const href = (change: Partial<Filters>) => {
    const p = { ...current, ...change };
    const q = new URLSearchParams();
    if (p.year) q.set("year", String(p.year));
    if (p.tag) q.set("tag", p.tag);
    const notList = (p.not ?? []).filter((s) => s !== p.tag);
    if (notList.length) q.set("not", notList.join(","));
    if (p.species) q.set("species", p.species);
    else if (p.wildlife) q.set("wildlife", p.wildlife);
    if (p.sort) q.set("sort", p.sort);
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
          {excludedTags.length > 0 && <>, not <span className="text-white">{excludedTags.map((t) => t.name).join(", ")}</span></>}
          {activeSpecies && <> of <span className="text-white">{activeSpecies.commonName}</span></>}
        </span>
        {processing && <span className="text-sm text-amber-400">Processing {processingCount}…</span>}
        <nav className="ml-auto flex gap-1 rounded-full border border-neutral-700 p-0.5 text-sm" aria-label="Sort">
          <SortLink href={href({ sort: undefined })} active={!sort}>Date taken</SortLink>
          <SortLink href={href({ sort: "added" })} active={sort === "added"}>Recently added</SortLink>
        </nav>
        <Link href="/admin/upload" className=" rounded bg-white px-3 py-1.5 text-sm font-medium text-black">
          Upload
        </Link>
      </div>

      {years.length > 1 && (
        <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter by year">
          <FilterLink href={href({ year: undefined })} active={!year}>All years</FilterLink>
          {years.map((y) => (
            <FilterLink key={y.year} href={href({ year: y.year })} active={year === y.year}>
              {y.year} <span className="opacity-60">{y.count}</span>
            </FilterLink>
          ))}
        </nav>
      )}

      {tags.length > 0 && (
        <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Filter by tag">
          <span className="text-neutral-500">Tags</span>
          <FilterLink href={href({ tag: undefined, not: [] })} active={!tag && !not.length}>All</FilterLink>
          {tags.map((t) => {
            const excluded = not.includes(t.slug);
            return (
              <TagFilter
                key={t.id}
                name={t.name}
                count={t.count}
                state={tag === t.slug ? "only" : excluded ? "excluded" : "off"}
                // Clicking the name shows only this tag (again: back to all tags).
                onlyHref={href({ tag: tag === t.slug ? undefined : t.slug, not: not.filter((s) => s !== t.slug) })}
                // The minus leaves photos with this tag out (again: lets them back in).
                excludeHref={href({
                  tag: tag === t.slug ? undefined : tag,
                  not: excluded ? not.filter((s) => s !== t.slug) : [...not, t.slug],
                })}
              />
            );
          })}
          <Link href="/admin/tags" className="ml-1 text-neutral-500 underline hover:text-white">Manage</Link>
        </nav>
      )}

      {wildlifeCount > 0 && (
        <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Filter by wildlife">
          <span className="text-neutral-500">Wildlife</span>
          <FilterLink href={href({ wildlife: undefined, species: undefined })} active={!wildlife && !species}>All</FilterLink>
          <FilterLink href={href({ wildlife: "yes", species: undefined })} active={wildlife === "yes" && !species}>
            Has a species <span className="opacity-60">{wildlifeCount}</span>
          </FilterLink>
          <FilterLink href={href({ wildlife: "no", species: undefined })} active={wildlife === "no" && !species}>No species</FilterLink>
          {activeSpecies && <FilterLink href={href({ species })} active>{activeSpecies.commonName}</FilterLink>}
          <Link href="/admin/wildlife" className="ml-1 text-neutral-500 underline hover:text-white">Manage</Link>
        </nav>
      )}

      {photos.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">
          {tag || not.length || year || wildlife || species ? (
            <>No photos match. <Link href="/admin/library" className="text-white underline">Clear filters</Link>.</>
          ) : (
            <>No photos yet. <Link href="/admin/upload" className="text-white underline">Upload some</Link>.</>
          )}
        </p>
      ) : (
        <LibraryGrid groups={groups} albums={albums} tags={tags} groupNoun={sort === "added" ? "day" : "month"} />
      )}
    </div>
  );
}

function SortLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-3 py-1 ${active ? "bg-white text-black" : "text-neutral-400 hover:text-white"}`}
    >
      {children}
    </Link>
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

/** A tag chip: the name filters to this tag; the minus excludes photos that have it. */
function TagFilter({
  name, count, state, onlyHref, excludeHref,
}: {
  name: string;
  count: number;
  state: "off" | "only" | "excluded";
  onlyHref: string;
  excludeHref: string;
}) {
  const border =
    state === "only" ? "border-white" : state === "excluded" ? "border-red-800" : "border-neutral-700 hover:border-neutral-500";
  return (
    <span className={`inline-flex overflow-hidden rounded-full border ${border}`}>
      <Link
        href={onlyHref}
        aria-current={state === "only" ? "page" : undefined}
        className={`py-1 pl-3 pr-2 ${state === "only" ? "bg-white text-black" : state === "excluded" ? "text-red-300 line-through" : ""}`}
      >
        {name} <span className="opacity-60">{count}</span>
      </Link>
      <Link
        href={excludeHref}
        title={state === "excluded" ? `Include photos tagged ${name}` : `Exclude photos tagged ${name}`}
        aria-label={state === "excluded" ? `Include ${name}` : `Exclude ${name}`}
        className={`border-l px-2 py-1 ${
          state === "excluded"
            ? "border-red-800 bg-red-950 text-red-300"
            : state === "only"
              ? "border-neutral-300 bg-white text-neutral-500 hover:text-black"
              : "border-neutral-700 text-neutral-500 hover:text-red-300"
        }`}
      >
        −
      </Link>
    </span>
  );
}
