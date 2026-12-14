/**
 * Deletes data created by the e2e smoke test, and nothing else: photos whose filename
 * matches "<run>-e2e-…", albums titled "E2E Trip …", tags, species, Journal posts and categories
 * named "e2e-…", plus their files.
 *
 *   npm run e2e:clean            # every e2e run
 *   (used by smoke.spec.ts for just its own run)
 */
import { DeleteObjectsCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";

export async function cleanupE2E(run?: string) {
  try { process.loadEnvFile(".env"); } catch { /* env may come from the shell */ }
  const db = new PrismaClient();
  try {
    const photos = await db.photo.findMany({
      where: run ? { originalFilename: { startsWith: `${run}-e2e-` } } : { originalFilename: { contains: "-e2e-" } },
      select: { id: true, originalKey: true },
    });
    const albums = await db.album.findMany({
      where: run ? { title: `E2E Trip ${run}` } : { title: { startsWith: "E2E Trip " } },
      select: { id: true },
    });
    const s3 = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? "us-east-1",
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
    });
    const keys = photos.map((p) => p.originalKey);
    for (const prefix of [...photos.map((p) => `variants/${p.id}/`), ...albums.map((a) => `exports/${a.id}/`)]) {
      const list = await s3.send(new ListObjectsV2Command({ Bucket: process.env.S3_BUCKET, Prefix: prefix }));
      keys.push(...(list.Contents ?? []).map((o) => o.Key!));
    }
    for (let i = 0; i < keys.length; i += 1000) {
      await s3.send(new DeleteObjectsCommand({
        Bucket: process.env.S3_BUCKET,
        Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) },
      }));
    }
    await db.album.deleteMany({ where: { id: { in: albums.map((a) => a.id) } } });
    await db.photo.deleteMany({ where: { id: { in: photos.map((p) => p.id) } } });
    const tags = await db.tag.deleteMany({ where: { slug: { startsWith: run ? `e2e-${run}-` : "e2e-" } } });
    const species = await db.species.deleteMany({ where: { slug: { startsWith: run ? `e2e-${run}-` : "e2e-" } } });
    const posts = await db.post.deleteMany({ where: { slug: { startsWith: run ? `e2e-${run}-` : "e2e-" } } });
    await db.postCategory.deleteMany({ where: { slug: { startsWith: run ? `e2e-${run}-` : "e2e-" } } });
    return { photos: photos.length, albums: albums.length, tags: tags.count, species: species.count, posts: posts.count, files: keys.length };
  } finally {
    await db.$disconnect();
  }
}

// Run directly: delete every e2e run's data.
if (process.argv[1]?.replace(/\\/g, "/").endsWith("e2e/cleanup.ts")) {
  cleanupE2E().then((r) =>
    console.log(`Removed ${r.albums} test album(s), ${r.photos} test photo(s), ${r.tags} test tag(s), ${r.species} test species, ${r.posts} test post(s), ${r.files} file(s).`),
  );
}
