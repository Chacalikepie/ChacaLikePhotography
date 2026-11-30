# ChacaLikesPhotography

A photography portfolio. You upload photos and they're organized automatically by capture date. You build albums with preset, custom-grid or story layouts, and you can export albums to print-ready PDFs.

**Stack:** Next.js 15 · TypeScript · Tailwind · Prisma/Postgres · S3-compatible storage (MinIO locally, Cloudflare R2 in production) · Auth.js · Playwright (PDF export).

## Features

- **Upload:** drag and drop. Files go straight from the browser to storage, and duplicates are detected.
- **Automatic date organization:** the capture date comes from EXIF, or the file date if there's no EXIF date. Times are kept as local time where the photo was taken. You can fix dates by hand.
- **Processing:** photos are turned upright and resized to 400 / 1200 / 2400 px (WebP, plus AVIF for 2400), with a blurred preview. Camera, lens and settings are extracted.
- **Library:** grouped by year and month. Select photos to favourite, hide, tag, add to an album or delete them. Shift-click selects a range, here and in the album photo picker.
- **Tags:** tag photos on their page or many at once from the library. Filter the library and the album photo picker by tag, and rename, merge or delete tags under Admin → Tags. Visitors get a page per tag (`/tags/street`) and tag filters on the timeline, but only for tags on public photos.
- **Public site:**
  - Home: a random photo fills the screen (portrait on phones, landscape elsewhere), with your albums in masonry below.
  - Photos: every public photo in masonry (or rows), filterable by tag, year and favourites, with newest/oldest order. More load as you scroll, and filters live in the URL so views can be shared.
  - Albums, timeline, tag pages, photo pages, lightbox.
- **Light and dark mode:** a toggle in the site and admin headers. It follows the device setting until you pick one, and remembers your choice. Story book pages keep their own paper colour, and PDFs are unaffected.
- **Albums:** six layouts that all share the same content, so switching layouts loses nothing:
  - Justified rows, Masonry, Slideshow, Full bleed
  - **Custom grid:** drag and resize photos and text, with page-break guides for print
  - **Story:** a book. On the web each page fills the whole window and scrolling moves one page at a time; the site header slides away while you read (scroll above the first page, or move the mouse to the top, to bring it back). In the editor and PDFs pages are 3:2 sheets. Each page has a template:
    - Cover, Story (photo + day marker, heading and text, or mirrored), One image, Picture tiles, Custom grid, Map, Text
    - "Auto-layout pages" makes a first draft: a cover, then a story page per day followed by tile pages
    - Drag a photo on the page preview to choose which part of it fills its frame (arrow keys nudge, double-click re-centres). On custom grid pages, switch to "Position photos" first. The choice carries to the site, thumbnails and PDFs.
- **PDF export:** A4, Letter, A3, 8×8″ / 12×12″ photobook, or 12×8″ landscape (one Story page per PDF page). Options:
  - Margins, bleed, crop marks (TrimBox/BleedBox are set in the PDF)
  - Cover page, photo notes page
  - Full-resolution originals for print
- **Privacy:** GPS is stored but never sent to public pages. Story maps show only the markers you save.

## Local setup

Requires Node 20+ and Docker Desktop.

```bash
cp .env.example .env
npx auth secret                          # copy the value into AUTH_SECRET in .env
npm run hash-password -- "your-password" # paste into ADMIN_PASSWORD_HASH
docker compose up -d                     # Postgres :5432, MinIO :9000 (console :9001)
npm install
npx playwright install chromium          # headless browser for PDF export
npm run db:migrate
npm run dev
```

- Site: http://localhost:3000
- Admin: http://localhost:3000/admin
- MinIO console: http://localhost:9001 (minioadmin / minioadmin)

Tests:
- `npm test`: unit tests, layout render tests, and one real Chromium PDF render.
- `E2E_ADMIN_PASSWORD=… npm run e2e`: full browser run against the running dev server (login → upload → album in every layout → book pages → publish → PDF). It creates its own test photos (dated 2001) and album, then deletes them. `npm run e2e:clean` removes any left behind, and nothing else.

Supported uploads: JPEG, PNG, WebP, TIFF, AVIF. HEIC isn't supported, so export iPhone photos as JPEG.

## Deploying (Fly.io + Neon + Cloudflare R2)

The app container holds no data, so you can stop or delete it between uses and only pay while it runs.

1. **Database:** create a free [Neon](https://neon.tech) project and copy its connection string.
2. **Storage:** create a Cloudflare R2 bucket.
   - Connect a custom domain (or enable the public r2.dev URL). Only the `variants/` files need to be public; originals and PDFs are fetched through signed links.
   - Create an R2 API token with read/write access to the bucket.
   - Add a **CORS policy** so the browser can upload directly:
     ```json
     [{ "AllowedOrigins": ["https://your-domain.com"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600 }]
     ```
3. **Fly.io:** install `flyctl`, then:
   ```bash
   fly apps create <your-app-name>        # and set `app` in fly.toml to match
   fly secrets set DATABASE_URL='postgres://…neon…' \
     S3_ENDPOINT='https://<account-id>.r2.cloudflarestorage.com' S3_REGION=auto \
     S3_BUCKET=photos S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… S3_FORCE_PATH_STYLE=true \
     S3_PUBLIC_URL='https://photos.your-domain.com' \
     AUTH_SECRET=… ADMIN_EMAIL=… ADMIN_PASSWORD_HASH=… SITE_URL='https://your-domain.com'
   fly deploy                             # runs database migrations, then starts the app
   ```

**Pausing:** the app sleeps on its own when idle and wakes on the next visit. To turn it fully off, run `fly scale count 0`; run `fly scale count 1` to bring it back. Your photos (R2) and data (Neon) stay put.

**Background work while sleeping:** photo processing and PDF exports run inside the app. The library and export dialog keep the app awake while they're open, and anything unfinished resumes when the app next starts.
