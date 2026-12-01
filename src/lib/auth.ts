import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "./auth.config";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Single-admin auth: the only valid account is defined by env vars.
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
        const hash = adminPasswordHash();
        if (!adminEmail || !hash) return null;

        const { email, password } = parsed.data;
        if (email.toLowerCase() !== adminEmail) return null;
        if (!(await bcrypt.compare(password, hash))) return null;

        return { id: "admin", email: adminEmail, name: "Admin" };
      },
    }),
  ],
});

/**
 * ADMIN_PASSWORD_HASH is normally base64 (from `npm run hash-password`), because Next.js's
 * .env loader mangles the `$` characters in a raw bcrypt hash. A raw hash is accepted too.
 */
export function adminPasswordHash(value = process.env.ADMIN_PASSWORD_HASH): string | null {
  const v = value?.trim();
  if (!v) return null;
  if (v.startsWith("$2")) return v;
  const decoded = Buffer.from(v, "base64").toString("utf8");
  return decoded.startsWith("$2") ? decoded : null;
}

/** Guard for API route handlers and server actions. */
export async function requireAdmin() {
  // The public-only deployment has no admin at all (no login, no AUTH_SECRET).
  if (process.env.PUBLIC_ONLY === "true") throw new UnauthorizedError();
  const session = await auth();
  if (!session?.user) throw new UnauthorizedError();
  return session;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
  }
}
