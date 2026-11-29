// Runs once when the Next.js server starts. The import must sit inside this check so
// Node-only code (Prisma, sharp, S3) is left out of the Edge bundle.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
