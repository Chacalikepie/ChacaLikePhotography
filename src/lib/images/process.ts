import { db } from "@/lib/db";
import { getObjectBuffer, putObject } from "@/lib/s3";
import { readMetadata } from "./exif";
import { generateImages, variantKey } from "./variants";

/**
 * Process one uploaded photo: read EXIF, make the resized versions, store them, mark READY.
 * Safe to re-run (variants are upserted), which is what "retry" relies on.
 */
export async function processPhoto(photoId: string): Promise<void> {
  const photo = await db.photo.findUnique({ where: { id: photoId } });
  if (!photo) return;

  await db.photo.update({ where: { id: photoId }, data: { status: "PROCESSING", error: null } });

  try {
    const original = await getObjectBuffer(photo.originalKey);
    const [meta, images] = await Promise.all([readMetadata(original), generateImages(original)]);

    await Promise.all(
      images.variants.map((v) =>
        putObject(variantKey(photoId, v.size, v.format), v.buffer, `image/${v.format}`),
      ),
    );

    // The upload already set takenAt from the file date (or upload time); EXIF wins if present.
    const { takenAtExif, ...exifFields } = meta;
    const taken = takenAtExif
      ? { takenAt: takenAtExif, takenAtSource: "EXIF" as const }
      : { takenAt: photo.takenAt, takenAtSource: photo.takenAtSource };

    await db.$transaction([
      ...images.variants.map((v) =>
        db.photoVariant.upsert({
          where: { photoId_size_format: { photoId, size: v.size, format: v.format } },
          create: {
            photoId, size: v.size, format: v.format,
            key: variantKey(photoId, v.size, v.format), width: v.width, height: v.height,
          },
          update: { key: variantKey(photoId, v.size, v.format), width: v.width, height: v.height },
        }),
      ),
      db.photo.update({
        where: { id: photoId },
        data: {
          ...exifFields,
          ...taken,
          width: images.width,
          height: images.height,
          placeholder: images.placeholder,
          status: "READY",
          error: null,
        },
      }),
    ]);
  } catch (err) {
    console.error(`[process] photo ${photoId} failed`, err);
    await db.photo.update({
      where: { id: photoId },
      data: { status: "FAILED", error: err instanceof Error ? err.message.slice(0, 500) : "Unknown error" },
    });
  }
}

// --- Minimal in-process queue --------------------------------------------------------
// Image processing is CPU/memory heavy, so at most MAX_CONCURRENT run at once.
// Kept behind enqueuePhotoProcessing() so it can be swapped for a real job queue later.
// Nothing is lost on restart: unfinished photos stay PENDING/PROCESSING in the database
// and resumePendingPhotos() picks them up on server start.

const MAX_CONCURRENT = 2;
const g = globalThis as unknown as { __photoQueue?: { queue: string[]; queued: Set<string>; running: number } };
const state = (g.__photoQueue ??= { queue: [], queued: new Set(), running: 0 });

export function enqueuePhotoProcessing(photoId: string) {
  if (state.queued.has(photoId)) return;
  state.queued.add(photoId);
  state.queue.push(photoId);
  pump();
}

function pump() {
  while (state.running < MAX_CONCURRENT && state.queue.length) {
    const id = state.queue.shift()!;
    state.running++;
    processPhoto(id).finally(() => {
      state.running--;
      state.queued.delete(id);
      pump();
    });
  }
}

export async function resumePendingPhotos() {
  const pending = await db.photo.findMany({
    where: { status: { in: ["PENDING", "PROCESSING"] } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  pending.forEach((p) => enqueuePhotoProcessing(p.id));
  if (pending.length) console.log(`[process] resumed ${pending.length} unfinished photo(s)`);
}
