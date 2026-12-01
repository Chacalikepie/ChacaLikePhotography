import { db } from "@/lib/db";
import { createQueue } from "@/lib/jobs";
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
        putObject(variantKey(photoId, v.size, v.format), v.buffer, `image/${v.format}`, "public"),
      ),
    );

    // The upload already set takenAt from the file date (or upload time); EXIF wins if present,
    // except over a date you set by hand.
    const { takenAtExif, ...exifFields } = meta;
    const taken = takenAtExif && photo.takenAtSource !== "MANUAL"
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

// Image processing is CPU/memory heavy, so at most 2 run at once.
const queue = createQueue("process", 2, processPhoto);

export function enqueuePhotoProcessing(photoId: string) {
  queue.enqueue(photoId);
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
