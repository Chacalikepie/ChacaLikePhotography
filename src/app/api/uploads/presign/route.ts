import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { db } from "@/lib/db";
import { presignPut } from "@/lib/s3";
import { ACCEPTED_TYPES, presignSchema } from "@/lib/uploads";

// Step 1 of an upload: check for duplicates, then hand back a URL the browser PUTs to directly.
export const POST = adminRoute(async (req) => {
  const body = presignSchema.parse(await req.json());

  const existing = await db.photo.findUnique({ where: { hash: body.hash }, select: { id: true } });
  if (existing) {
    return NextResponse.json({ duplicate: true, photoId: existing.id });
  }

  const key = `originals/${randomUUID()}.${ACCEPTED_TYPES[body.contentType]}`;
  const url = await presignPut(key, body.contentType);
  return NextResponse.json({ duplicate: false, key, url });
});
