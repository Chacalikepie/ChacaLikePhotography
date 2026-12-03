import Link from "next/link";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { createAlbum, moveAlbum } from "@/lib/albums/actions";
import { getAlbumCards } from "@/lib/albums/queries";
import { formatDateRange } from "@/lib/photos/format";

export const dynamic = "force-dynamic";

export default async function AdminAlbumsPage() {
  const albums = await getAlbumCards({ publishedOnly: false });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-semibold">Albums</h1>

      <form action={createAlbum} className="flex flex-wrap gap-2">
        <input
          name="title" required placeholder="New album title, e.g. Japan, Spring 2024"
          className="min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-3 py-2"
        />
        <button className="rounded bg-white px-4 py-2 font-medium text-black">Create album</button>
      </form>

      {albums.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">
          No albums yet. Create one above, or select photos in the <Link href="/admin/library" className="text-white underline">library</Link> and add them to a new album.
        </p>
      ) : (
        <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
          {albums.map((a, i) => (
            <li key={a.id} className="flex items-center gap-4 p-3">
              <div className="h-16 w-20 shrink-0 overflow-hidden rounded bg-neutral-900">
                {a.cover && <PhotoImage photo={a.cover} sizes="80px" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/albums/${a.id}/edit`} className="font-medium hover:underline">{a.title}</Link>
                <p className="truncate text-sm text-neutral-500">
                  {[`${a.photoCount} photos`, a.location, formatDateRange(a.startDate, a.endDate)].filter(Boolean).join(" · ")}
                </p>
              </div>
              {!a.showInAlbums && <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-400" title="Not listed on the Albums page">Hidden from Albums</span>}
              {a.pin && <span className="rounded-full bg-sky-950 px-2 py-0.5 text-xs text-sky-300" title="Pinned on the Travel map">📍 Travel</span>}
              {a.locked && <span className="rounded-full bg-amber-950 px-2 py-0.5 text-xs text-amber-300">🔒 Password</span>}
              <span className={`rounded-full px-2 py-0.5 text-xs ${a.isPublished ? "bg-emerald-950 text-emerald-300" : "bg-neutral-800 text-neutral-400"}`}>
                {a.isPublished ? "Published" : "Draft"}
              </span>
              <div className="flex flex-col">
                <MoveButton id={a.id} direction="up" disabled={i === 0} />
                <MoveButton id={a.id} direction="down" disabled={i === albums.length - 1} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MoveButton({ id, direction, disabled }: { id: string; direction: "up" | "down"; disabled: boolean }) {
  return (
    <form action={moveAlbum.bind(null, id, direction)}>
      <button disabled={disabled} aria-label={`Move ${direction}`} className="px-2 text-neutral-500 hover:text-white disabled:opacity-20">
        {direction === "up" ? "▲" : "▼"}
      </button>
    </form>
  );
}
