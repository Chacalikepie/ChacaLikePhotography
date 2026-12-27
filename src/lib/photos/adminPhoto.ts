import { db } from "@/lib/db";
import { getAllTags, getPhotoTags, type TagCount } from "@/lib/tags/queries";
import { getPhotoSpecies } from "@/lib/species/queries";
import { choiceFromSpecies, type SpeciesChoice } from "@/lib/species/types";
import { publicPhotoSelect, toPublicPhoto } from "./public";
import type { PublicPhoto } from "./types";

/** Everything the admin photo editor shows, as plain data (the page and the library overlay share it). */
export type AdminPhotoData = {
  id: string;
  photo: PublicPhoto | null; // null until it has finished processing
  status: string;
  originalFilename: string;
  takenAt: string; // full ISO, wall-clock-as-UTC
  takenAtSource: "EXIF" | "FILE" | "UPLOAD" | "MANUAL";
  lat: number | null;
  lng: number | null;
  isPublic: boolean;
  albums: { id: string; title: string }[];
  tagSuggestions: TagCount[];
  initial: {
    title: string; caption: string; alt: string; isFavorite: boolean; onHomepage: boolean; isPublic: boolean;
    takenAt: string; tags: string[]; species: SpeciesChoice[];
  };
};

export async function getAdminPhoto(id: string): Promise<AdminPhotoData | null> {
  const row = await db.photo.findUnique({
    where: { id },
    select: {
      ...publicPhotoSelect,
      isFavorite: true, onHomepage: true, isPublic: true, takenAtSource: true, originalFilename: true, status: true, lat: true, lng: true,
      blocks: { select: { album: { select: { id: true, title: true } } } },
    },
  });
  if (!row) return null;
  const [tags, allTags, species] = await Promise.all([getPhotoTags(id), getAllTags(), getPhotoSpecies(id)]);
  return {
    id,
    photo: row.variants.length ? toPublicPhoto(row) : null,
    status: row.status,
    originalFilename: row.originalFilename,
    takenAt: row.takenAt.toISOString(),
    takenAtSource: row.takenAtSource,
    lat: row.lat,
    lng: row.lng,
    isPublic: row.isPublic,
    albums: [...new Map(row.blocks.map((b) => [b.album.id, b.album])).values()],
    tagSuggestions: allTags,
    initial: {
      title: row.title ?? "",
      caption: row.caption ?? "",
      alt: row.alt ?? "",
      isFavorite: row.isFavorite,
      onHomepage: row.onHomepage,
      isPublic: row.isPublic,
      takenAt: row.takenAt.toISOString().slice(0, 16),
      tags: tags.map((t) => t.name),
      species: species.map(choiceFromSpecies),
    },
  };
}
