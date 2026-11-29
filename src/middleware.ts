import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

// Edge-safe instance: checks the session cookie only (no bcrypt/Node APIs).
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: ["/admin/:path*"],
};
