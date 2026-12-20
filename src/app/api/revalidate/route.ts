import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";

/**
 * Throws away every cached public page, so the next visit to each renders fresh.
 *
 * The public pages are cached (see `revalidate` in each page). The live admin runs on your
 * own computer, so its own revalidatePath calls can't reach Vercel; instead, after any
 * database write it calls this (see notifyPagesChanged in lib/db.ts), with the shared
 * REVALIDATE_SECRET. It's the one API route the public-only deployment keeps (middleware.ts).
 */
export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || !safeEqual(given, secret)) return new Response("Not found", { status: 404 });
  // Everything under the root layout: the site is small, so a full refresh is cheap.
  revalidatePath("/", "layout");
  return Response.json({ revalidated: true });
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
