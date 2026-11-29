import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { db } from "@/lib/db";
import { toWallClock, resolveTakenAt } from "@/lib/images/exif";
import { enqueuePhotoProcessing } from "@/lib/images/process";
import { bucket, s3 } from "@/lib/s3";
import { completeSchema } from "@/lib/uploads";

// Step 2 of an upload: the file is in storage, so record it and queue processing.
export const POST = adminRoute(async (req) => {
  const body = completeSchema.parse(await req.json());

  try {
    await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: body.key }));
  } catch {
    return NextResponse.json({ error: "Uploaded file not found in storage" }, { status: 400 });
  }

  // Provisional date until EXIF is read during processing.
  const now = new Date();
  const taken = resolveTakenAt({
    exif: null,
    fileLastModified:
      body.lastModified !== undefined ? toWallClock(body.lastModified, body.tzOffsetMinutes ?? 0) : null,
    uploadedAt: toWallClock(now.getTime(), body.tzOffsetMinutes ?? 0),
  });

  try {
    const photo = await db.photo.create({
      data: {
        hash: body.hash,
        originalKey: body.key,
        originalFilename: body.filename,
        mimeType: body.contentType,
        ...taken,
      },
      select: { id: true },
    });
    enqueuePhotoProcessing(photo.id);
    return NextResponse.json({ photoId: photo.id });
  } catch (err) {
    // Same file uploaded twice at the same moment: the hash is unique.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const existing = await db.photo.findUnique({ where: { hash: body.hash }, select: { id: true } });
      return NextResponse.json({ duplicate: true, photoId: existing?.id });
    }
    throw err;
  }
});
