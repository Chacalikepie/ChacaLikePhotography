"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Gallery } from "@/components/gallery/Gallery";
import { PhotoMasonry } from "@/components/gallery/PhotoMasonry";
import type { PhotoFilters } from "@/lib/photos/public";
import { loadMorePublicPhotos } from "@/lib/photos/publicActions";
import type { PublicPhoto } from "@/lib/photos/types";
import type { TagCount } from "@/lib/tags/queries";

export type PhotosView = "masonry" | "rows";

type Props = {
  initialPhotos: PublicPhoto[];
  total: number;
  filters: PhotoFilters;
  view: PhotosView;
  tags: TagCount[];
  years: number[];
};

export function PhotosBrowser({ initialPhotos, total, filters, view, tags, years }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [photos, setPhotos] = useState(initialPhotos);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = photos.length < total;

  /** Change one filter, keeping the others, via the URL (so views can be shared). */
  function update(change: Partial<PhotoFilters & { view: PhotosView }>) {
    const next = { ...filters, view, ...change };
    const q = new URLSearchParams();
    if (next.tag) q.set("tag", next.tag);
    if (next.year) q.set("year", String(next.year));
    if (next.favourites) q.set("fav", "1");
    if (next.sort === "oldest") q.set("sort", "oldest");
    if (next.view === "rows") q.set("view", "rows");
    const s = q.toString();
    router.push(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  // Infinite scroll: load the next page when the sentinel gets near the viewport.
  useEffect(() => {
    if (!hasMore || error || !sentinel.current) return;
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting || loading) return;
        setLoading(true);
        try {
          const next = await loadMorePublicPhotos(filters, photos.length);
          setPhotos((list) => {
            const seen = new Set(list.map((p) => p.id));
            return [...list, ...next.photos.filter((p) => !seen.has(p.id))];
          });
        } catch {
          setError(true);
        } finally {
          setLoading(false);
        }
      },
      { rootMargin: "1200px 0px" },
    );
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, [hasMore, error, loading, filters, photos.length]);

  const filtered = !!(filters.tag || filters.year || filters.favourites);
  const select = "rounded-full border border-neutral-800 bg-neutral-950 px-3 py-1.5 text-sm hover:border-neutral-600";

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Filter photos">
        {tags.length > 0 && (
          <select aria-label="Tag" value={filters.tag ?? ""} onChange={(e) => update({ tag: e.target.value || undefined })} className={select}>
            <option value="">All tags</option>
            {tags.map((t) => <option key={t.id} value={t.slug}>#{t.name} ({t.count})</option>)}
          </select>
        )}
        {years.length > 1 && (
          <select aria-label="Year" value={filters.year ?? ""} onChange={(e) => update({ year: Number(e.target.value) || undefined })} className={select}>
            <option value="">All years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
        <button
          aria-pressed={!!filters.favourites}
          onClick={() => update({ favourites: !filters.favourites || undefined })}
          className={`${select} ${filters.favourites ? "border-white bg-white text-black hover:border-white" : ""}`}
        >
          ★ Favourites
        </button>
        <select aria-label="Sort" value={filters.sort ?? "newest"} onChange={(e) => update({ sort: e.target.value as PhotoFilters["sort"] })} className={select}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        {filtered && (
          <button onClick={() => update({ tag: undefined, year: undefined, favourites: undefined })} className="px-2 text-sm text-neutral-400 underline hover:text-white">
            Clear filters
          </button>
        )}

        <span className="ml-auto text-sm text-neutral-500">{total} photo{total === 1 ? "" : "s"}</span>
        <div className="flex overflow-hidden rounded-full border border-neutral-800 text-sm" role="group" aria-label="Layout">
          {(["masonry", "rows"] as const).map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => update({ view: v })}
              className={`px-3 py-1.5 capitalize ${view === v ? "bg-white text-black" : "text-neutral-400 hover:text-white"}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Photos */}
      {photos.length === 0 ? (
        <p className="py-16 text-center text-neutral-500">No photos match these filters.</p>
      ) : view === "rows" ? (
        <Gallery sections={[{ key: "all", photos }]} />
      ) : (
        <PhotoMasonry photos={photos} />
      )}

      {hasMore && (
        <div ref={sentinel} className="py-8 text-center text-sm text-neutral-500">
          {error ? (
            <button onClick={() => setError(false)} className="underline">Couldn&apos;t load more. Try again</button>
          ) : (
            "Loading more…"
          )}
        </div>
      )}
    </div>
  );
}
