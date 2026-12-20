import type { Metadata } from "next";
import { readFilters } from "@/lib/filterPath";
import { JournalView } from "../../JournalView";

// A filtered view of /journal: the middleware rewrites /journal?… here (see lib/filterPath.ts),
// so each combination of filters is cached on its own. Rendered on first visit.
export const revalidate = 3600;
export const generateStaticParams = () => [];
export const metadata: Metadata = { title: "Journal · ChacaLikePhotography" };

type Props = { params: Promise<{ q: string }> };

export default async function FilteredPage({ params }: Props) {
  return <JournalView category={readFilters("/journal", (await params).q).category} />;
}
