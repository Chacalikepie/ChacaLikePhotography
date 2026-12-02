import type { Metadata } from "next";
import { getPublicPhotosPage, getPublicYears, type PhotoFilters } from "@/lib/photos/public";
import { getPublicTags } from "@/lib/tags/queries";
import { PhotosBrowser, type PhotosView } from "./PhotosBrowser";
import { Eyebrow } from "@/components/site/Eyebrow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Favorites · ChacaLikePhotography" };

type Search = { tag?: string; year?: string; sort?: string; view?: string };

/** Every favorite (★ in the admin), filterable; masonry by default. Filters live in the URL. */
export default async function PhotosPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const filters: PhotoFilters = {
    tag: sp.tag || undefined,
    year: Number(sp.year) || undefined,
    sort: sp.sort === "oldest" ? "oldest" : "newest",
  };
  const view: PhotosView = sp.view === "rows" ? "rows" : "masonry";
  const [page, tags, years] = await Promise.all([getPublicPhotosPage(filters), getPublicTags(), getPublicYears()]);

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>The best of the library</Eyebrow>
        <h1 className="font-serif text-4xl font-light tracking-tight sm:text-5xl">Favorites</h1>
      </div>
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
