import type { Metadata } from "next";
import { readFilters } from "@/lib/filterPath";
import { FavoritesView } from "../../FavoritesView";

// A filtered view of /favorites: the middleware rewrites /favorites?… here (see lib/filterPath.ts),
// so each combination of filters is cached on its own. Rendered on first visit.
export const revalidate = 3600;
export const generateStaticParams = () => [];
export const metadata: Metadata = { title: "Favorites · ChacaLikePhotography" };

type Props = { params: Promise<{ q: string }> };

export default async function FilteredPage({ params }: Props) {
  return <FavoritesView sp={readFilters("/favorites", (await params).q)} />;
}
