import type { NextAuthConfig } from "next-auth";

// Edge-safe part of the auth config, used by middleware. It only checks the session
// cookie. The Credentials provider (bcrypt) lives in auth.ts, which runs on Node.
export const authConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/admin/login" },
  providers: [],
  callbacks: {
    // Only /admin/* (except login) requires a session.
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      if (pathname.startsWith("/admin/login")) return true;
      if (pathname.startsWith("/admin")) return !!auth?.user;
      return true;
    },
  },
} satisfies NextAuthConfig;
