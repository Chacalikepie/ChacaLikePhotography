"use client";

import Link from "next/link";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import type { AdminPhotoData } from "@/lib/photos/adminPhoto";
import { formatCamera, formatSettings, formatTakenDate } from "@/lib/photos/format";
import { PhotoDetailsForm, type FormHandlers } from "./PhotoDetailsForm";

const DATE_SOURCE = { EXIF: "photo metadata", FILE: "file date", UPLOAD: "upload time", MANUAL: "set by hand" } as const;

/** A photo with its details and edit form: the admin photo page, and the library's photo overlay. */
export function PhotoEditor({ data, fromLibrary = false, ...handlers }: { data: AdminPhotoData; fromLibrary?: boolean } & FormHandlers) {
  const { id, photo } = data;
  return (
    <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
      <div className="flex items-start justify-center rounded-lg bg-neutral-900">
        {photo ? (
          <PhotoImage key={id} photo={photo} sizes="(max-width: 768px) 100vw, 60vw" priority className="max-h-[75vh] w-auto max-w-full object-contain" />
        ) : (
          <p className="p-10 text-neutral-500">Status: {data.status}</p>
        )}
      </div>
      <div className="space-y-5">
        <div className="space-y-1 text-sm">
          <p className="break-all font-medium">{data.originalFilename}</p>
          <p className="text-neutral-400">
            {formatTakenDate(data.takenAt, true)}
            <span className="text-neutral-600"> · date from {DATE_SOURCE[data.takenAtSource]}</span>
          </p>
          {photo && <p className="text-neutral-400">{[formatCamera(photo.exif), photo.exif.lens, formatSettings(photo.exif)].filter(Boolean).join(" · ")}</p>}
          {data.lat != null && data.lng != null && (
            <p className="text-neutral-500">GPS {data.lat.toFixed(4)}, {data.lng.toFixed(4)} <span className="text-neutral-600">(private, never shown publicly)</span></p>
          )}
          {data.albums.length > 0 && (
            <p className="text-neutral-400">
              In: {data.albums.map((a, i) => (
                <span key={a.id}>{i > 0 && ", "}<Link href={`/admin/albums/${a.id}/edit`} className="underline">{a.title}</Link></span>
              ))}
            </p>
          )}
          {data.isPublic && photo && <Link href={`/photo/${id}`} target="_blank" className="text-neutral-400 underline">View on site</Link>}
        </div>
        {/* Keyed by photo, so moving to another photo starts its form afresh. */}
        <PhotoDetailsForm key={id} id={id} fromLibrary={fromLibrary} initial={data.initial} tagSuggestions={data.tagSuggestions} {...handlers} />
      </div>
    </div>
  );
}
