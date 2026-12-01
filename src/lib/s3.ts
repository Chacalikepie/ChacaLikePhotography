import {
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Two storage locations:
 * - "private": originals and PDF exports. Only the admin reads them. Configured by S3_*
 *   (your local MinIO when the admin runs on your computer).
 * - "public": the resized photos visitors see (variants/). Configured by PUBLIC_S3_*
 *   (e.g. Cloudflare R2) and served from S3_PUBLIC_URL. When PUBLIC_S3_BUCKET isn't set,
 *   everything lives in the S3_* store, as in local development.
 */
export type Store = "private" | "public";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
}

const prefix = (store: Store) => (store === "public" && process.env.PUBLIC_S3_BUCKET ? "PUBLIC_S3_" : "S3_");

export const bucket = (store: Store = "private") => required(`${prefix(store)}BUCKET`);

const clients = new Map<string, S3Client>();
export function s3(store: Store = "private"): S3Client {
  const p = prefix(store);
  let client = clients.get(p);
  if (!client) {
    client = new S3Client({
      endpoint: process.env[`${p}ENDPOINT`],
      region: process.env[`${p}REGION`] ?? "us-east-1",
      forcePathStyle: process.env[`${p}FORCE_PATH_STYLE`] === "true",
      credentials: {
        accessKeyId: required(`${p}ACCESS_KEY_ID`),
        secretAccessKey: required(`${p}SECRET_ACCESS_KEY`),
      },
    });
    clients.set(p, client);
  }
  return client;
}

/** Presigned URL the browser can PUT an original to directly (private store). */
export function presignPut(key: string, contentType: string, expiresIn = 900) {
  return getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }),
    { expiresIn },
  );
}

/** Presigned URL for downloading a private object (originals, PDF exports). */
export function presignGet(key: string, expiresIn = 900, downloadName?: string) {
  return getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
      ResponseContentDisposition: downloadName
        ? `attachment; filename="${downloadName}"`
        : undefined,
    }),
    { expiresIn },
  );
}

export async function getObjectBuffer(key: string, store: Store = "private"): Promise<Buffer> {
  const res = await s3(store).send(new GetObjectCommand({ Bucket: bucket(store), Key: key }));
  if (!res.Body) throw new Error(`Empty object ${key}`);
  return Buffer.from(await res.Body.transformToByteArray());
}

export function putObject(key: string, body: Buffer, contentType: string, store: Store = "private") {
  return s3(store).send(
    new PutObjectCommand({
      Bucket: bucket(store),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
}

export async function deleteObjects(keys: string[], store: Store = "private") {
  // S3 allows up to 1000 keys per request.
  for (let i = 0; i < keys.length; i += 1000) {
    await s3(store).send(
      new DeleteObjectsCommand({
        Bucket: bucket(store),
        Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
      }),
    );
  }
}

/** Public URL for a resized photo (variants/ in the public store). */
export function publicUrl(key: string): string {
  return `${required("S3_PUBLIC_URL").replace(/\/$/, "")}/${key}`;
}
