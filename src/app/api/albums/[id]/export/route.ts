import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/api";
import { db } from "@/lib/db";
import { exportOptionsSchema, type ExportOptions } from "@/lib/export/options";
import { enqueueAlbumExport } from "@/lib/export/run";
import { presignGet } from "@/lib/s3";

type Ctx = { params: Promise<{ id: string }> };

/** Start a PDF export of the album. */
export const POST = adminRoute<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const options = exportOptionsSchema.parse(await req.json());
  const album = await db.album.findUnique({ where: { id }, select: { id: true } });
  if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });

  const job = await db.albumExport.create({ data: { albumId: id, options: options as Prisma.InputJsonObject } });
  enqueueAlbumExport(job.id);
  return NextResponse.json({ id: job.id });
});

const PART_SUFFIX: Record<ExportOptions["part"], string> = { all: "", cover: "-cover", interior: "-interior" };
const partOf = (o: unknown) => exportOptionsSchema.shape.part.catch("all").parse((o as { part?: unknown } | null)?.part);

/** Recent exports for the album, with download links for finished ones. */
export const GET = adminRoute<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const album = await db.album.findUnique({ where: { id }, select: { slug: true } });
  if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });

  const jobs = await db.albumExport.findMany({ where: { albumId: id }, orderBy: { createdAt: "desc" }, take: 10 });
  const exports = await Promise.all(
    jobs.map(async (j) => ({
      id: j.id,
      status: j.status,
      error: j.error,
      options: j.options,
      createdAt: j.createdAt.toISOString(),
      downloadUrl: j.key ? await presignGet(j.key, 3600, `${album.slug}${PART_SUFFIX[partOf(j.options)]}.pdf`) : null,
    })),
  );
  return NextResponse.json({ exports });
});
