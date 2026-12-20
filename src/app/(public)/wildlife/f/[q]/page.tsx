import type { Metadata } from "next";
import { readFilters } from "@/lib/filterPath";
import { WildlifeView } from "../../WildlifeView";

// A filtered view of /wildlife: the middleware rewrites /wildlife?… here (see lib/filterPath.ts),
// so each combination of filters is cached on its own. Rendered on first visit.
export const revalidate = 3600;
export const generateStaticParams = () => [];
export const metadata: Metadata = { title: "Wildlife · ChacaLikePhotography" };

type Props = { params: Promise<{ q: string }> };

export default async function FilteredPage({ params }: Props) {
  return <WildlifeView params={readFilters("/wildlife", (await params).q)} />;
}
