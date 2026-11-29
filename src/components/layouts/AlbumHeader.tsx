import type { AlbumDetails } from "@/lib/albums/types";
import { formatDateRange } from "@/lib/photos/format";

export function AlbumHeader({ album }: { album: Pick<AlbumDetails, "title" | "description" | "location" | "startDate" | "endDate"> }) {
  const meta = [album.location, formatDateRange(album.startDate, album.endDate)].filter(Boolean).join(" · ");
  return (
    <header className="mx-auto max-w-3xl space-y-3 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">{album.title}</h1>
      {meta && <p className="text-sm uppercase tracking-widest text-neutral-500">{meta}</p>}
      {album.description && <p className="whitespace-pre-line text-neutral-300 print:text-neutral-700">{album.description}</p>}
    </header>
  );
}
