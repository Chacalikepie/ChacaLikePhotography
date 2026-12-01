import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextMiddleware, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";

// Edge-safe instance: checks the session cookie only (no bcrypt/Node APIs).
const { auth } = NextAuth(authConfig);

/**
 * - Public-only deployment (PUBLIC_ONLY=true, e.g. on Vercel): the admin, its APIs and the
 *   PDF print pages don't exist there, so they're "not found" (no login page to attack).
 * - Otherwise: /admin/* needs a session (see authConfig.authorized).
 */
export default function middleware(req: NextRequest, ev: NextFetchEvent) {
  if (process.env.PUBLIC_ONLY === "true") return new NextResponse("Not found", { status: 404 });
  if (req.nextUrl.pathname.startsWith("/admin")) return (auth as unknown as NextMiddleware)(req, ev);
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*", "/print/:path*"],
};
