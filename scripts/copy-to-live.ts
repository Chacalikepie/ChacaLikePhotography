/**
 * One-time copy of your local library to the live setup:
 *   - every database row: local Postgres (DATABASE_URL in .env) → Neon (DATABASE_URL in .env.live)
 *   - every resized photo: local MinIO (S3_* in .env) → R2 (PUBLIC_S3_* in .env.live)
 * Originals and PDF exports stay in your local MinIO, where the live admin keeps using them.
 *
 *   npm run admin:migrate   # first: create the tables in Neon
 *   npm run live:copy
 *
 * Safe to re-run if it stops part-way through the file copy: files already in R2 are
 * skipped. The database copy refuses to run if Neon already has photos.
 */
import fs from "node:fs";
import { parseEnv } from "node:util";
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Prisma, PrismaClient } from "@prisma/client";

type Env = Record<string, string | undefined>;
const local = parseEnv(fs.readFileSync(".env", "utf8")) as Env;
const live = process.env as Env;

function need(env: Env, name: string, file: string): string {
  const v = env[name];
  if (!v) throw new Error(`${name} is missing from ${file}`);
  return v;
}

function client(env: Env, p: string, file: string) {
  return new S3Client({
    endpoint: env[`${p}ENDPOINT`],
    region: env[`${p}REGION`] ?? "us-east-1",
    forcePathStyle: env[`${p}FORCE_PATH_STYLE`] === "true",
    credentials: { accessKeyId: need(env, `${p}ACCESS_KEY_ID`, file), secretAccessKey: need(env, `${p}SECRET_ACCESS_KEY`, file) },
  });
}

// Parents before children, so foreign keys are satisfied.
const MODELS = ["Tag", "Photo", "PhotoVariant", "PhotoTag", "Species", "PhotoSpecies", "Album", "AlbumBlock", "AlbumExport", "AlbumAutoTag", "SiteSetting"] as const;
const delegate = (db: PrismaClient, model: string) =>
  (db as unknown as Record<string, { findMany: (a?: object) => Promise<object[]>; createMany: (a: object) => Promise<{ count: number }> }>)[
    model[0].toLowerCase() + model.slice(1)
  ];

async function copyDatabase(from: PrismaClient, to: PrismaClient) {
  if ((await to.photo.count()) > 0) {
    console.log("Neon already has photos, so the database copy is skipped (delete them first to copy again).");
    return;
  }
  for (const model of MODELS) {
    // Null JSON values must be written as DbNull.
    const jsonFields = Prisma.dmmf.datamodel.models.find((m) => m.name === model)!.fields.filter((f) => f.type === "Json").map((f) => f.name);
    const rows = (await delegate(from, model).findMany()) as Record<string, unknown>[];
    for (const r of rows) for (const f of jsonFields) if (r[f] === null) r[f] = Prisma.DbNull;
    for (let i = 0; i < rows.length; i += 500) {
      await delegate(to, model).createMany({ data: rows.slice(i, i + 500) });
    }
    console.log(`  ${model}: ${rows.length}`);
  }
}

async function copyVariants(keys: string[]) {
  const src = client(local, "S3_", ".env");
  const srcBucket = need(local, "S3_BUCKET", ".env");
  const dst = client(live, "PUBLIC_S3_", ".env.live");
  const dstBucket = need(live, "PUBLIC_S3_BUCKET", ".env.live");
  let copied = 0, skipped = 0, done = 0;

  async function copyOne(key: string) {
    try {
      await dst.send(new HeadObjectCommand({ Bucket: dstBucket, Key: key }));
      skipped++;
    } catch {
      const obj = await src.send(new GetObjectCommand({ Bucket: srcBucket, Key: key }));
      await dst.send(new PutObjectCommand({
        Bucket: dstBucket,
        Key: key,
        Body: Buffer.from(await obj.Body!.transformToByteArray()),
        ContentType: obj.ContentType,
        CacheControl: "public, max-age=31536000, immutable",
      }));
      copied++;
    }
    if (++done % 100 === 0) console.log(`  ${done} / ${keys.length} files`);
  }

  const queue = [...keys];
  await Promise.all(Array.from({ length: 8 }, async () => { for (let k = queue.shift(); k; k = queue.shift()) await copyOne(k); }));
  console.log(`  ${copied} copied, ${skipped} already there`);
}

async function main() {
  const fromUrl = need(local, "DATABASE_URL", ".env");
  const toUrl = need(live, "DATABASE_URL", ".env.live");
  if (fromUrl === toUrl) throw new Error(".env and .env.live point at the same database; nothing to copy.");
  if (!live.PUBLIC_S3_BUCKET) throw new Error("PUBLIC_S3_BUCKET is missing from .env.live (the R2 bucket for resized photos).");

  const from = new PrismaClient({ datasourceUrl: fromUrl });
  const to = new PrismaClient({ datasourceUrl: toUrl });
  try {
    console.log("Copying the database to Neon…");
    await copyDatabase(from, to);
    console.log("Copying resized photos to R2…");
    const variants = await to.photoVariant.findMany({ select: { key: true } });
    await copyVariants(variants.map((v) => v.key));
    console.log("Done. Start the live admin with `npm run admin`, and deploy the site to Vercel.");
  } finally {
    await Promise.all([from.$disconnect(), to.$disconnect()]);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
