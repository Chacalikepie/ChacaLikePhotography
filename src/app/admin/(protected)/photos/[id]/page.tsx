import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { db } from "@/lib/db";
import { formatCamera, formatSettings, formatTakenDate } from "@/lib/photos/format";
import { publicPhotoSelect, toPublicPhoto } from "@/lib/photos/public";
import { getAllTags, getPhotoTags } from "@/lib/tags/queries";
import { getPhotoSpecies } from "@/lib/species/queries";
import { choiceFromSpecies } from "@/lib/species/types";
import { PhotoDetailsForm } from "./PhotoDetailsForm";

export const dynamic = "force-dynamic";

export default async function AdminPhotoPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const fromLibrary = (await searchParams).from === "library";
  const row = await db.photo.findUnique({
    where: { id },
    select: {
      ...publicPhotoSelect,
      isFavorite: true, onHomepage: true, isPublic: true, takenAtSource: true, originalFilename: true, status: true, lat: true, lng: true,
      blocks: { select: { album: { select: { id: true, title: true } } } },
    },
  });
  if (!row) notFound();
  const [tags, allTags, species] = await Promise.all([getPhotoTags(id), getAllTags(), getPhotoSpecies(id)]);
  const photo = row.variants.length ? toPublicPhoto(row) : null;
  const albums = [...new Map(row.blocks.map((b) => [b.album.id, b.album])).values()];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/admin/library" className="text-sm text-neutral-400 hover:text-white">← Library</Link>
      <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
        <div className="flex items-start justify-center rounded-lg bg-neutral-900">
          {photo ? (
            <PhotoImage photo={photo} sizes="(max-width: 768px) 100vw, 60vw" priority className="max-h-[75vh] w-auto max-w-full object-contain" />
          ) : (
            <p className="p-10 text-neutral-500">Status: {row.status}</p>
          )}
        </div>
        <div className="space-y-5">
          <div className="space-y-1 text-sm">
            <p className="break-all font-medium">{row.originalFilename}</p>
            <p className="text-neutral-400">
              {formatTakenDate(row.takenAt.toISOString(), true)}
              <span className="text-neutral-600"> · date from {{ EXIF: "photo metadata", FILE: "file date", UPLOAD: "upload time", MANUAL: "set by hand" }[row.takenAtSource]}</span>
            </p>
            {photo && <p className="text-neutral-400">{[formatCamera(photo.exif), photo.exif.lens, formatSettings(photo.exif)].filter(Boolean).join(" · ")}</p>}
            {row.lat != null && row.lng != null && (
              <p className="text-neutral-500">GPS {row.lat.toFixed(4)}, {row.lng.toFixed(4)} <span className="text-neutral-600">(private, never shown publicly)</span></p>
            )}
            {albums.length > 0 && (
              <p className="text-neutral-400">
                In: {albums.map((a, i) => (
                  <span key={a.id}>{i > 0 && ", "}<Link href={`/admin/albums/${a.id}/edit`} className="underline">{a.title}</Link></span>
                ))}
              </p>
            )}
            {row.isPublic && photo && <Link href={`/photo/${id}`} target="_blank" className="text-neutral-400 underline">View on site</Link>}
          </div>
          <PhotoDetailsForm
            id={id}
            fromLibrary={fromLibrary}
            initial={{
              title: row.title ?? "",
              caption: row.caption ?? "",
              alt: row.alt ?? "",
              isFavorite: row.isFavorite,
              onHomepage: row.onHomepage,
              isPublic: row.isPublic,
              takenAt: row.takenAt.toISOString().slice(0, 16),
              tags: tags.map((t) => t.name),
              species: species.map(choiceFromSpecies),
            }}
            tagSuggestions={allTags}
          />
        </div>
      </div>
    </div>
  );
}
