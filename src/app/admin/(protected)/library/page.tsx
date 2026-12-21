import Link from "next/link";
import { db } from "@/lib/db";
import { countLibrary, getLibraryPage, getPhotoMonths, getPhotoYears, type LibraryFilter } from "@/lib/photos/queries";
import { getAllTags } from "@/lib/tags/queries";
import { AutoRefresh, LinkSelect, type LinkOption } from "./client";
import { LibraryGrid } from "./LibraryGrid";

export const dynamic = "force-dynamic";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string; tag?: string; not?: string; wildlife?: string; species?: string; album?: string; fav?: string; home?: string; sort?: string }>;
}) {
  const { year: yearParam, month: monthParam, tag, not: notParam, wildlife: wildlifeParam, species, album: albumParam, fav: favParam, home: homeParam, sort: sortParam } = await searchParams;
  const sort = sortParam === "added" ? "added" : undefined;
  const year = yearParam ? Number(yearParam) || undefined : undefined;
  const monthNum = Number(monthParam);
  const month = Number.isInteger(monthNum) && monthNum >= 1 && monthNum <= 12 ? monthNum : undefined;
  // Excluded tags: comma-separated slugs. A tag can't be both shown and excluded.
  const not = [...new Set((notParam ?? "").split(",").filter((s) => s && s !== tag))];
  const wildlife = wildlifeParam === "yes" || wildlifeParam === "no" ? wildlifeParam : undefined;
  const yesNo = (v?: string) => (v === "yes" || v === "no" ? v : undefined);
  const album = yesNo(albumParam);
  const fav = yesNo(favParam);
  const home = yesNo(homeParam);
  const filter: LibraryFilter = { year, month, tag, excludeTags: not, wildlife, species, inAlbum: album, favorite: fav, home, sort };
  const [photos, counts, years, months, albums, processingCount, tags, wildlifeCount, favCount, homeCount, activeSpecies] = await Promise.all([
    getLibraryPage(filter),
    countLibrary(filter),
    getPhotoYears(),
    getPhotoMonths(year),
    db.album.findMany({ select: { id: true, title: true }, orderBy: [{ order: "asc" }, { createdAt: "desc" }] }),
    // Counted across the whole library: until EXIF is read, a new photo sits under its
    // upload date, so it may be outside the year being viewed and move into it later.
    db.photo.count({ where: { status: { in: ["PENDING", "PROCESSING"] } } }),
    getAllTags(),
    db.photo.count({ where: { species: { some: {} } } }),
    db.photo.count({ where: { isFavorite: true } }),
    db.photo.count({ where: { onHomepage: true } }),
    species ? db.species.findUnique({ where: { slug: species }, select: { id: true, commonName: true } }) : null,
  ]);
  const processing = processingCount > 0;
  const activeTag = tag ? tags.find((t) => t.slug === tag) : undefined;
  const excludedTags = tags.filter((t) => not.includes(t.slug));

  // Filters combine; each link keeps the others (a species implies wildlife).
  type Filters = { year?: number; month?: number; tag?: string; not?: string[]; wildlife?: "yes" | "no"; species?: string; album?: "yes" | "no"; fav?: "yes" | "no"; home?: "yes" | "no"; sort?: "added" };
  const current: Filters = { year, month, tag, not, wildlife, species, album, fav, home, sort };
  const href = (change: Partial<Filters>) => {
    const p = { ...current, ...change };
    const q = new URLSearchParams();
    if (p.year) q.set("year", String(p.year));
    if (p.month) q.set("month", String(p.month));
    if (p.tag) q.set("tag", p.tag);
    const notList = (p.not ?? []).filter((s) => s !== p.tag);
    if (notList.length) q.set("not", notList.join(","));
    if (p.species) q.set("species", p.species);
    else if (p.wildlife) q.set("wildlife", p.wildlife);
    if (p.album) q.set("album", p.album);
    if (p.fav) q.set("fav", p.fav);
    if (p.home) q.set("home", p.home);
    if (p.sort) q.set("sort", p.sort);
    const s = q.toString();
    return s ? `/admin/library?${s}` : "/admin/library";
  };

  // Dropdown options; each is a link that keeps the other filters.
  const monthName = (m: number) => new Date(Date.UTC(2000, m - 1, 1)).toLocaleString("en", { month: "long", timeZone: "UTC" });
  const monthCounts = new Map(months.map((m) => [m.month, m.count]));
  const yearOptions: LinkOption[] = [
    { label: "All years", href: href({ year: undefined }) },
    ...years.map((y) => ({ label: `${y.year} (${y.count})`, href: href({ year: y.year }) })),
  ];
  const monthOptions: LinkOption[] = [
    { label: "All months", href: href({ month: undefined }) },
    ...Array.from({ length: 12 }, (_, i) => {
      const n = monthCounts.get(i + 1) ?? 0;
      // Keep the current month choosable even if it has no photos in this year.
      return { label: n ? `${monthName(i + 1)} (${n})` : monthName(i + 1), href: href({ month: i + 1 }), disabled: !n && month !== i + 1 };
    }),
  ];
  const albumOptions: LinkOption[] = [
    { label: "All", href: href({ album: undefined }) },
    { label: "In an album", href: href({ album: "yes" }) },
    { label: "Not in an album", href: href({ album: "no" }) },
  ];
  const wildlifeOptions: LinkOption[] = [
    { label: "All", href: href({ wildlife: undefined, species: undefined }) },
    { label: `Has a species (${wildlifeCount})`, href: href({ wildlife: "yes", species: undefined }) },
    { label: "No species", href: href({ wildlife: "no", species: undefined }) },
    ...(activeSpecies ? [{ label: activeSpecies.commonName, href: href({ species }) }] : []),
  ];
  const favOptions: LinkOption[] = [
    { label: "All", href: href({ fav: undefined }) },
    { label: `★ Favourites (${favCount})`, href: href({ fav: "yes" }) },
    { label: "Not favourites", href: href({ fav: "no" }) },
  ];
  const homeOptions: LinkOption[] = [
    { label: "All", href: href({ home: undefined }) },
    { label: `⌂ On the home page (${homeCount})`, href: href({ home: "yes" }) },
    { label: "Not on the home page", href: href({ home: "no" }) },
  ];
  const wildlifeValue = species ? href({ species }) : href({ wildlife, species: undefined });

  return (
    <div className="space-y-6">
      <AutoRefresh active={processing} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Library</h1>
        <span className="text-sm text-neutral-400">
          {counts.total} photo{counts.total === 1 ? "" : "s"}{activeTag && <> tagged <span className="text-white">{activeTag.name}</span></>}
          {excludedTags.length > 0 && <>, not <span className="text-white">{excludedTags.map((t) => t.name).join(", ")}</span></>}
          {activeSpecies && <> of <span className="text-white">{activeSpecies.commonName}</span></>}
          {(year || month) && (
            <> taken in <span className="text-white">
              {[month && new Date(Date.UTC(2000, month - 1, 1)).toLocaleString("en", { month: "long", timeZone: "UTC" }), year].filter(Boolean).join(" ")}
            </span></>
          )}
          {album === "no" && <>, not in an album</>}
          {album === "yes" && <>, in an album</>}
          {fav === "yes" && <>, favourites</>}
          {fav === "no" && <>, not favourites</>}
          {home === "yes" && <>, on the home page</>}
          {home === "no" && <>, not on the home page</>}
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

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          {years.length > 0 && (
            <div className="flex items-center gap-2">
              <LinkSelect label="Year" value={href({})} options={yearOptions} />
              <LinkSelect label="Month" hideLabel value={href({})} options={monthOptions} />
              {(year || month) && <Link href={href({ year: undefined, month: undefined })} className="text-neutral-500 underline hover:text-white">Clear</Link>}
            </div>
          )}
          {albums.length > 0 && <LinkSelect label="Albums" value={href({})} options={albumOptions} />}
          <LinkSelect label="Favourites" value={href({})} options={favOptions} />
          <LinkSelect label="Home" value={href({})} options={homeOptions} />
          {wildlifeCount > 0 && (
            <div className="flex items-center gap-2">
              <LinkSelect label="Wildlife" value={wildlifeValue} options={wildlifeOptions} />
              <Link href="/admin/wildlife" className="text-neutral-500 underline hover:text-white">Manage</Link>
            </div>
          )}
        </div>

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
      </div>

      {counts.total === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">
          {tag || not.length || year || month || wildlife || species || album || fav || home ? (
            <>No photos match. <Link href="/admin/library" className="text-white underline">Clear filters</Link>.</>
          ) : (
            <>No photos yet. <Link href="/admin/upload" className="text-white underline">Upload some</Link>.</>
          )}
        </p>
      ) : (
        <LibraryGrid
          // A new filter starts a fresh list; a refresh (after an edit) keeps what's loaded.
          key={JSON.stringify(filter)}
          filter={filter} firstPage={photos} total={counts.total} groupCounts={counts.groups}
          albums={albums} tags={tags} groupNoun={sort === "added" ? "day" : "month"}
        />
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
