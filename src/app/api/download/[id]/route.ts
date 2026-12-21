import { publicUrl } from "@/lib/s3";

/**
 * The lightbox's Download button: the photo's large web version (the same file the lightbox
 * shows, never the original), sent as a file to save. Images are served from the storage
 * domain, where browsers ignore a link's `download` attribute, hence this same-site route.
 * One of the API routes the public-only deployment keeps (middleware.ts).
 *
 * No database lookup: it only passes on a file that's already publicly readable at its URL.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return new Response("Not found", { status: 404 });

  const src = publicUrl(`variants/${id}/large.webp`);
  const res = await fetch(src);
  if (!res.ok || !res.body) return new Response("Not found", { status: 404 });

  // Vercel caps a function's response at about 4.5 MB; past that, just show the image.
  const size = Number(res.headers.get("content-length"));
  if (size > 4_300_000) return Response.redirect(src, 302);

  const name = fileName(new URL(req.url).searchParams.get("name")) || `photo-${id}`;
  return new Response(res.body, {
    headers: {
      "Content-Type": "image/webp",
      ...(size && { "Content-Length": String(size) }),
      "Content-Disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}.webp"; filename*=UTF-8''${encodeURIComponent(name)}.webp`,
      // Cached by the CDN, so repeat downloads don't run this function.
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

/** A safe file name (no extension) from a title: no path or quote characters, not too long. */
function fileName(raw: string | null): string {
  return (raw ?? "").replace(/[\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
}
