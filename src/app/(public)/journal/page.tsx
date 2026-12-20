import type { Metadata } from "next";
import { JournalView } from "./JournalView";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
// Filtered views are cached separately under ./f/[q].
export const revalidate = 3600;
export const metadata: Metadata = { title: "Journal · ChacaLikePhotography" };

export default function Page() {
  return <JournalView />;
}
