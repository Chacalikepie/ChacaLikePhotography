import type { Metadata } from "next";
import { getPublicPhotosPage, getPublicYears, type PhotoFilters } from "@/lib/photos/public";
import { getPublicTags } from "@/lib/tags/queries";
import { PhotosBrowser, type PhotosView } from "./PhotosBrowser";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Photos · ChacaLikesPhotography" };

type Search = { tag?: string; year?: string; fav?: string; sort?: string; view?: string };

/** Every public photo, filterable; masonry by default. Filters live in the URL. */
export default async function PhotosPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const filters: PhotoFilters = {
    tag: sp.tag || undefined,
    year: Number(sp.year) || undefined,
    favourites: sp.fav === "1" || undefined,
    sort: sp.sort === "oldest" ? "oldest" : "newest",
  };
  const view: PhotosView = sp.view === "rows" ? "rows" : "masonry";
  const [page, tags, years] = await Promise.all([getPublicPhotosPage(filters), getPublicTags(), getPublicYears()]);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Photos</h1>
      <PhotosBrowser
        // Remount (reset the loaded list) whenever the filters change.
        key={JSON.stringify(filters)}
        initialPhotos={page.photos}
        total={page.total}
        filters={filters}
        view={view}
        tags={tags}
        years={years.map((y) => y.year)}
      />
    </div>
  );
}
