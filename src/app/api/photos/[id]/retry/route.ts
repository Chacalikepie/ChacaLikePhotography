import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { db } from "@/lib/db";
import { enqueuePhotoProcessing } from "@/lib/images/process";

export const POST = adminRoute<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const { id } = await params;
  const photo = await db.photo.findUnique({ where: { id }, select: { id: true } });
  if (!photo) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.photo.update({ where: { id }, data: { status: "PENDING", error: null } });
  enqueuePhotoProcessing(id);
  return NextResponse.json({ ok: true });
});
