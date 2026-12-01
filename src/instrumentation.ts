// Runs once when the Next.js server starts. The import must sit inside this check so
// Node-only code (Prisma, sharp, S3) is left out of the Edge bundle.
export async function register() {
  // The public-only deployment never processes photos or exports PDFs.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.PUBLIC_ONLY !== "true") {
    await import("./instrumentation-node");
  }
}
