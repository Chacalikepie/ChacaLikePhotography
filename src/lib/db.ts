import { PrismaClient } from "@prisma/client";
import { revalidatePath } from "next/cache";

/**
 * Public pages are cached, so after any change they need refreshing. Every database write
 * (from a server action, an API route, the photo-processing jobs or a script) does that here:
 *
 * - This server's own cache, straight away when the write happens during a request (a save
 *   in the admin), so the next page you open is already up to date. Outside a request (the
 *   processing jobs, scripts) that isn't possible, so it falls back to the call below.
 * - The public site (Vercel), when REVALIDATE_SECRET is set (in .env.live, not in .env: the
 *   local development database has nothing to do with the live site). A couple of seconds
 *   after the last write in a burst, one request goes to its /api/revalidate, and to this
 *   server's own when it couldn't be refreshed directly.
 *
 * The public site itself (PUBLIC_ONLY) never writes, so none of this runs there.
 */
const WRITES = new Set([
  "create", "createMany", "createManyAndReturn",
  "update", "updateMany", "updateManyAndReturn", "upsert",
  "delete", "deleteMany",
  "$executeRaw", "$executeRawUnsafe",
]);
const QUIET_MS = 2000;

const enabled = process.env.PUBLIC_ONLY !== "true";
const secret = process.env.REVALIDATE_SECRET;
const siteUrl = process.env.SITE_URL;
const selfUrl = `http://localhost:${process.env.PORT || 3000}`;

let timer: ReturnType<typeof setTimeout> | undefined;
let refreshSelf = false;

function pagesChanged() {
  let refreshedSelf = false;
  try {
    // Everything under the root layout: the site is small, so a full refresh is cheap.
    revalidatePath("/", "layout");
    refreshedSelf = true;
  } catch {
    // Not inside a request (a background job or a script).
  }
  if (!secret) return;
  refreshSelf ||= !refreshedSelf;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const targets = new Set([siteUrl, refreshSelf ? selfUrl : undefined].filter((u): u is string => !!u));
    refreshSelf = false;
    for (const base of targets) {
      fetch(new URL("/api/revalidate", base), {
        method: "POST",
        headers: { authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(10_000),
      }).then(
        (res) => { if (!res.ok) console.warn(`[revalidate] ${base} answered ${res.status}`); },
        // This server isn't running when a script writes: nothing of its own to refresh.
        (err) => { if (base !== selfUrl) console.warn(`[revalidate] ${base}: ${err}`); },
      );
    }
  }, QUIET_MS);
}

function createClient() {
  const client = new PrismaClient();
  if (!enabled) return client;
  return client.$extends({
    query: {
      async $allOperations({ operation, args, query }) {
        const result = await query(args);
        if (WRITES.has(operation)) pagesChanged();
        return result;
      },
    },
  }) as unknown as PrismaClient;
}

// Reuse one client across hot reloads in dev.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
