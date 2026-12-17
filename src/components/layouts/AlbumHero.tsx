import { PhotoImage } from "@/components/gallery/PhotoImage";
import type { AlbumDetails } from "@/lib/albums/types";
import type { PublicPhoto } from "@/lib/photos/types";
import { formatDateRange } from "@/lib/photos/format";

type Album = Pick<AlbumDetails, "title" | "description" | "location" | "startDate" | "endDate">;

/**
 * The public album page's opening: the cover photo across the full width under the header,
 * with the title and place/dates over its bottom-left, and the description below it.
 * (The editor and PDF export keep the plain centred AlbumHeader.)
 */
export function AlbumHero({ album, cover }: { album: Album; cover: PublicPhoto }) {
  const meta = [album.location, formatDateRange(album.startDate, album.endDate)].filter(Boolean).join(" · ");
  return (
    <header className="space-y-10">
      {/* Break out of the page's max-width and top padding to fill the width. */}
      <div className="relative left-1/2 -mt-8 h-[62svh] min-h-80 w-screen -translate-x-1/2 overflow-hidden">
        {/* The photo fades out into the page at the bottom (mask, so it works in either theme). */}
        <div className="absolute inset-0 bg-neutral-900 [mask-image:linear-gradient(to_bottom,black_65%,transparent)]">
          <PhotoImage photo={cover} sizes="100vw" priority className="absolute inset-0 h-full w-full object-cover" />
          {/* Text over a photo: always a dark shade and white type, in either theme (keep-palette). */}
          <div className="keep-palette pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/60 via-black/25 to-transparent" />
        </div>
        <div className="keep-palette absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-20 sm:px-6 sm:pb-28">
          {meta && <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-white/80 sm:text-sm">{meta}</p>}
          <h1 className="max-w-4xl font-serif text-4xl font-light leading-[1.05] tracking-tight text-white drop-shadow-lg sm:text-6xl lg:text-7xl">
            {album.title}
          </h1>
        </div>
      </div>
      {album.description && (
        <p className="mx-auto max-w-3xl whitespace-pre-line text-center text-lg leading-relaxed text-neutral-300">{album.description}</p>
      )}
    </header>
  );
}
