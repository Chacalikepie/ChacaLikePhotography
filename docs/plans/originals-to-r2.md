# Plan: move live originals from local MinIO to a private R2 bucket

Status: **not started**. This plan was written on 2026-12-16 so the move can be picked up later.

## Why

Right now the live admin keeps the originals (the full-size uploaded files) and the PDF exports in MinIO on the main PC. That means only the main PC can upload, delete, reprocess or export PDFs. If the originals moved to a private R2 bucket:

- any computer running `pnpm admin` with `.env.live` becomes a full admin (the second computer is no longer limited to editing content);
- starting the admin on the second computer no longer marks unfinished photo and export jobs FAILED (`src/instrumentation-node.ts` resumes them on startup);
- the site's originals get an off-site copy.

What it does **not** do:

- It doesn't let you manage photos from the Vercel site. That site runs public pages only (`PUBLIC_ONLY=true`), and hosting the admin there would be a separate project limited by the Hobby plan.
- It isn't a backup of your photo collection. Deleting a photo in the admin also deletes its R2 original, and R2 has no undo. `E:\Pictures` remains the master set and needs its own backup.

## Where things stand (measured 2026-12-16)

- The MinIO bucket `photos` is shared by local dev (`.env`) and the live admin (`.env.live`).
- `originals/` holds 1,045 files, 9.9 GB: 899 used by live (Neon), about 8 GB, and 146 used by dev, 1.65 GB. 807 files no database used were deleted on 2026-12-16; their list is no longer needed.
- `exports/` holds about 106 MB of PDFs, from both dev and live.
- Resized copies (`variants/`) already live in the public R2 bucket `chaca-photos`.

## Code involved

There should be no code changes. `src/lib/s3.ts` already separates two stores:

- `"private"` uses the `S3_*` settings and holds originals and PDFs. This is what moves.
- `"public"` uses the `PUBLIC_S3_*` settings and holds the resized copies, which are already in R2.

Everything that touches the private store goes through `s3.ts`:

| What | Where | How it uses the private store |
|---|---|---|
| Upload | `src/app/api/uploads/presign/route.ts`, `complete/route.ts` | The browser PUTs to a presigned URL, so the bucket **needs CORS** |
| Processing | `src/lib/images/process.ts` | The server reads the original to make resized copies |
| Delete | `src/lib/photos/actions.ts` `deletePhotos` | Deletes the original after the database commit |
| PDF export | `src/lib/export/run.ts`, `src/app/api/albums/[id]/export/route.ts` | Writes `exports/…pdf`, then downloads through a presigned GET |
| Print quality | `src/app/print/albums/[id]/page.tsx` | `<img>` tags load presigned GETs (no CORS needed) |
| Folder import | `scripts/import-folders.ts` (`pnpm live:import`) | Server-side PUT; only reads the local folder |

## Steps

### 1. Create the bucket (Cloudflare dashboard)

1. In R2, create a bucket such as `chaca-originals`. Leave public access **off** and don't add a custom domain.
2. Create an API token with **Object Read & Write** scoped to that bucket only. Note the access key ID, the secret, and the S3 endpoint `https://<account-id>.r2.cloudflarestorage.com`.
3. Add a CORS policy so the admin's browser can upload directly:

   ```json
   [
     {
       "AllowedOrigins": ["http://localhost:3001"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

   If the second computer opens the admin under another address (a LAN IP, for example), add that origin too.

### 2. Write a copy script: `scripts/originals-to-r2.ts` (`pnpm live:originals`)

Model it on `scripts/copy-to-live.ts`. It should:

- read the source (MinIO) from the current `S3_*` settings and the destination from new `R2_ORIGINALS_*` settings, so `.env.live` can hold both during the move;
- copy **only what live uses**: every `Photo.originalKey` in Neon, plus every `AlbumExport.key` in Neon that isn't null;
- skip files already in R2 (HEAD first), so it can be re-run safely, and keep `ContentType`;
- copy a few files at a time, with progress output (about 8 GB);
- **check afterwards**: every live `originalKey` and export key exists in R2 with the same size as in MinIO; print any that don't and exit non-zero;
- never delete anything from MinIO.

### 3. Switch over

1. Stop `pnpm admin` on **both** computers, so no uploads land in MinIO during the copy.
2. Run the copy script until the check passes with zero missing.
3. In `.env.live` on the main PC, point the private store at R2:

   ```
   S3_ENDPOINT="https://<account-id>.r2.cloudflarestorage.com"
   S3_REGION="auto"
   S3_BUCKET="chaca-originals"
   S3_ACCESS_KEY_ID="…"
   S3_SECRET_ACCESS_KEY="…"
   S3_FORCE_PATH_STYLE="true"
   ```

   Leave the `PUBLIC_S3_*` and `S3_PUBLIC_URL` settings as they are. Remove the temporary `R2_ORIGINALS_*` settings.
4. Copy the updated `.env.live` to the second computer.
5. Leave `.env` (local dev) on MinIO.

### 4. Test on the live admin

On the main PC first, then on the second computer:

- [ ] Upload one photo. It reaches READY, and its resized copies appear on the public site.
- [ ] Download an existing PDF export; the link works.
- [ ] Export a PDF of an existing album at print quality; full-resolution images appear (this reads originals that were copied).
- [ ] Delete the test photo. Its original disappears from the R2 bucket, and its copies from `chaca-photos`.
- [ ] Restart the admin on the second computer; no jobs become FAILED.

### 5. Afterwards

- Keep MinIO's live originals as a frozen backup for a while; nothing new is written there. Delete them only once you're confident. Use a script that removes only keys Neon uses, so dev's 146 originals survive.
- Update `README.md` (Day to day / deploy notes) and `.env.example` comments to say that live originals are in R2.
- Watch R2 usage. The free tier is **10 GB per account**, shared with `chaca-photos`, so this setup starts at about that limit. Beyond it, storage costs about $0.015 per GB a month (about $0.15 a month at 2,000 photos). Check current pricing first.

## Rollback

Until MinIO's copies are deleted, rolling back means putting the old `S3_*` settings back into `.env.live`. Photos uploaded **after** the switch exist only in R2. Before rolling back, copy them back to MinIO by running the same script in the other direction.

## Open questions

- Turn on R2's "bucket lock" for some safety against mistaken deletes? That blocks the admin's own deletes for the lock period, so probably not, but worth deciding.
- Back up `E:\Pictures` separately (an external drive or a backup service). It's outside this app, but it's the real master copy.
