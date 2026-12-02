"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteObjects } from "@/lib/s3";

const ids = z.array(z.string().min(1)).min(1).max(5_000);

function revalidatePhotos() {
  revalidatePath("/admin/library");
  revalidatePath("/timeline");
  revalidatePath("/favorites");
  revalidatePath("/");
}

/** Bulk flags from the library toolbar. */
export async function setPhotoFlags(photoIds: string[], flags: { isFavorite?: boolean; onHomepage?: boolean; isPublic?: boolean }) {
  await requireAdmin();
  const data = z.object({ isFavorite: z.boolean().optional(), onHomepage: z.boolean().optional(), isPublic: z.boolean().optional() }).parse(flags);
  await db.photo.updateMany({ where: { id: { in: ids.parse(photoIds) } }, data });
  revalidatePhotos();
}

const detailsSchema = z.object({
  title: z.string().max(200),
  caption: z.string().max(2_000),
  alt: z.string().max(500),
  isFavorite: z.boolean(),
  onHomepage: z.boolean(),
  isPublic: z.boolean(),
  // YYYY-MM-DDTHH:mm wall-clock time, or null to leave the date alone.
  takenAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).nullable(),
});

export async function updatePhotoDetails(id: string, input: z.infer<typeof detailsSchema>) {
  await requireAdmin();
  const d = detailsSchema.parse(input);
  const empty = (s: string) => (s.trim() ? s.trim() : null);
  await db.photo.update({
    where: { id },
    data: {
      title: empty(d.title),
      caption: empty(d.caption),
      alt: empty(d.alt),
      isFavorite: d.isFavorite,
      onHomepage: d.onHomepage,
      isPublic: d.isPublic,
      ...(d.takenAt ? { takenAt: new Date(`${d.takenAt}:00.000Z`), takenAtSource: "MANUAL" as const } : {}),
    },
  });
  revalidatePhotos();
  revalidatePath(`/photo/${id}`);
}

/** Delete photos from the library and storage. Album blocks referencing them go too (cascade). */
export async function deletePhotos(photoIds: string[]) {
  await requireAdmin();
  const rows = await db.photo.findMany({
    where: { id: { in: ids.parse(photoIds) } },
    select: { id: true, originalKey: true, variants: { select: { key: true } } },
  });
  // Photo groups and Story pages refer to photos inside JSON, so there's no cascade: tidy them here.
  const gone = new Set(rows.map((r) => r.id));
  const jsonBlocks = await db.albumBlock.findMany({ where: { type: { in: ["PHOTO_GROUP", "PAGE"] } } });
  const groupUpdates = jsonBlocks
    .map((g) => {
      const data = (g.data ?? {}) as { photoIds?: string[]; cells?: { photoId: string | null }[] };
      const photoIds = data.photoIds?.filter((p) => !gone.has(p));
      const cells = data.cells?.filter((c) => !c.photoId || !gone.has(c.photoId));
      const changed = photoIds?.length !== data.photoIds?.length || cells?.length !== data.cells?.length;
      return changed ? { id: g.id, data: { ...data, photoIds, cells } } : null;
    })
    .filter((u): u is { id: string; data: { photoIds: string[] | undefined; cells: { photoId: string | null }[] | undefined } } => !!u);

  await db.$transaction([
    ...groupUpdates.map((u) => db.albumBlock.update({ where: { id: u.id }, data: { data: u.data } })),
    db.photo.deleteMany({ where: { id: { in: [...gone] } } }),
    // Tags no photo uses any more disappear from the tag lists.
    db.tag.deleteMany({ where: { photos: { none: {} } } }),
  ]);

  // Storage cleanup after the DB commit; a failure here only leaves orphaned files.
  await Promise.all([
    deleteObjects(rows.map((r) => r.originalKey), "private"),
    deleteObjects(rows.flatMap((r) => r.variants.map((v) => v.key)), "public"),
  ]).catch((err) => console.error("[photos] could not delete some files from storage", err));
  revalidatePhotos();
}
