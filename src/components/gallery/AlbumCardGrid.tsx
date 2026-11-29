import Link from "next/link";
import type { AlbumCard } from "@/lib/albums/queries";
import { formatDateRange } from "@/lib/photos/format";
import { PhotoImage } from "./PhotoImage";

export function AlbumCardGrid({ albums, hrefFor }: { albums: AlbumCard[]; hrefFor: (a: AlbumCard) => string }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {albums.map((a) => (
        <Link key={a.id} href={hrefFor(a)} className="group block">
          <div className="aspect-[4/3] overflow-hidden rounded-lg bg-neutral-900">
            {a.cover && (
              <PhotoImage
                photo={a.cover}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            )}
          </div>
          <div className="mt-3">
            <h3 className="font-medium">{a.title}</h3>
            <p className="text-sm text-neutral-500">
              {[a.location, formatDateRange(a.startDate, a.endDate), `${a.photoCount} photo${a.photoCount === 1 ? "" : "s"}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}
