import { worldShapes } from "@/lib/travel/geometry";

// The map's land and borders never change: build them at build time and cache hard.
export const dynamic = "force-static";

export function GET() {
  return Response.json(worldShapes(), {
    headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
