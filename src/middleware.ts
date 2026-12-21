import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextMiddleware, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";
import { albumHintCookie } from "@/lib/albums/hint";
import { FILTER_KEYS, filterPath } from "@/lib/filterPath";

// Edge-safe instance: checks the session cookie only (no bcrypt/Node APIs).
const { auth } = NextAuth(authConfig);

/**
 * - Public-only deployment (PUBLIC_ONLY=true, e.g. on Vercel): the admin, its APIs and the
 *   PDF print pages don't exist there, so they're "not found" (no login page to attack).
 *   The exceptions are /api/revalidate, which the live admin calls after changes, and
 *   /api/download/…, the lightbox's Download button.
 * - Otherwise: /admin/* needs a session (see authConfig.authorized).
 * - Public pages are cached, and a page that reads the URL's ?query can't be. So filtered
 *   views (/wildlife?group=birds) are rewritten to a path (/wildlife/f/…) that's cached
 *   on its own; the address bar keeps the ?query.
 * - Someone who has unlocked a password-protected album gets its uncached version, which
 *   checks their cookie; everyone else gets the cached password prompt.
 */
export default function middleware(req: NextRequest, ev: NextFetchEvent) {
  const { pathname } = req.nextUrl;

  if (/^\/(admin|api|print)(\/|$)/.test(pathname)) {
    if (pathname === "/api/revalidate" || pathname.startsWith("/api/download/")) return NextResponse.next();
    if (process.env.PUBLIC_ONLY === "true") return new NextResponse("Not found", { status: 404 });
    if (pathname.startsWith("/admin")) return (auth as unknown as NextMiddleware)(req, ev);
    return NextResponse.next();
  }

  const album = pathname.match(/^\/albums\/([^/]+)$/);
  if (album) {
    if (!req.cookies.has(albumHintCookie(decodeURIComponent(album[1])))) return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = `${pathname}/unlocked`;
    return NextResponse.rewrite(url);
  }

  if (pathname in FILTER_KEYS) {
    const base = pathname as keyof typeof FILTER_KEYS;
    const target = filterPath(base, req.nextUrl.searchParams);
    if (!target) return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = target;
    // The filters now live in the path; anything else (Next's own _rsc) stays.
    for (const k of FILTER_KEYS[base]) url.searchParams.delete(k);
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*", "/print/:path*", "/albums/:slug", "/favorites", "/wildlife", "/journal"],
};
