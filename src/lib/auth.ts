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
        const hash = process.env.ADMIN_PASSWORD_HASH;
        if (!adminEmail || !hash) return null;

        const { email, password } = parsed.data;
        if (email.toLowerCase() !== adminEmail) return null;
        if (!(await bcrypt.compare(password, hash))) return null;

        return { id: "admin", email: adminEmail, name: "Admin" };
      },
    }),
  ],
});

/** Guard for API route handlers and server actions. */
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) throw new UnauthorizedError();
  return session;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
  }
}
