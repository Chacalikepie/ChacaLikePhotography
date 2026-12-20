# ChacaLikePhotography

A photography portfolio. You upload photos and they're organized automatically by capture date. You build albums with preset, custom-grid or story layouts, and you can export albums to print-ready PDFs.

**Stack:** Next.js 15 · TypeScript · Tailwind · Prisma/Postgres · S3-compatible storage (MinIO locally, Cloudflare R2 in production) · Auth.js · Playwright (PDF export).

## Features

- **Upload:** drag and drop. Files go straight from the browser to storage, and duplicates are detected.
- **Automatic date organization:** the capture date comes from EXIF, or the file date if there's no EXIF date. Times are kept as local time where the photo was taken. You can fix dates by hand.
- **Processing:** photos are turned upright and resized to 400 / 1200 / 2400 px (WebP, plus AVIF for 2400), with a blurred preview. Camera, lens and settings are extracted.
- **Library:** grouped by year and month. Select photos to favourite (★), put on the home page (⌂), hide, tag, add to an album or delete them. Shift-click selects a range, here and in the album photo picker.
- **Wildlife field guide** (`/wildlife`): set a species on a photo's page, or on many photos at once with "Species…" in the library. Search by common or scientific name. Birds come from the eBird/Clements taxonomy, so names match eBird and Merlin (4-letter banding codes like GBHE work too); other animals come from iNaturalist. Either way the scientific name, order and family are filled in. Species can also be added by name only and fixed up later.
  - The public page groups species (Birds, Mammals, Reptiles…) in field-guide order, with an A–Z toggle. Birds follow the eBird/Clements checklist (`src/lib/species/ebird-taxonomy.json`; refresh it when eBird updates its taxonomy each year with `pnpm tsx scripts/build-ebird-taxonomy.ts`). Other animals sort by order, then family.
  - Each species gets a page (`/wildlife/great-blue-heron`) with its plate photo, your write-up and every public photo of it (favorite or not). Photos in password-protected albums never show.
  - Under Admin → Wildlife you write the page's intro and about each species (Markdown: bold, italic, links, lists; with a Preview tab), choose each species' plate photo and edit its names. The library can be filtered by species, "Has a species" or "No species".
- **Journal** (`/journal`): a blog. Under Admin → Journal, "New post" opens an editor with Markdown on the left and a live preview on the right; it saves as you type. Posts can have headings (`##`), links, lists, quotes and `---` dividers, plus library photos on their own lines: `[[photo ID]]` (text width), `[[row ID ID]]` (side by side, wider) or `[[wide ID]]` (whole page), with an optional caption after a `|`. The Insert buttons pick photos for you. Each post has a title, summary, cover photo, category and a date you can set to the past; drafts stay private until you press Publish, and a published post's URL stays the same even if you rename it.
  - The Journal page shows the newest post large and the rest as a list, with category filters. Categories (and the page intro) are edited on the Admin → Journal page.
  - Photos that aren't public, or are in a password-protected album, are left out of posts on the site (the preview marks them).
- **Tags:** tag photos on their page or many at once from the library. Filter the library and the album photo picker by tag, and rename, merge or delete tags under Admin → Tags. Visitors get a page per tag (`/tags/street`) and a tag filter on Favorites, but only for tags on favorites.
- **Public site:**
  - **Which photos show where:** outside albums the site only shows favorites (★) and home page photos (⌂). Every other photo is seen only inside its album.
  - Home: a random favorite or home page photo fills the screen (portrait on phones, landscape elsewhere), then Highlights in justified rows (photos marked ⌂ Home in the library; hidden until you have some), then your albums in masonry. Scrolling snaps from the photo to each section.
  - Favorites (`/favorites`, formerly Photos): every starred photo in masonry (or rows), filterable by tag and year, with newest/oldest order. More load as you scroll, and filters live in the URL so views can be shared.
  - Tag pages show favorites. Albums, photo pages, lightbox. (The old Timeline page was removed; `/timeline` redirects to Favorites.)
  - **Password-protected albums:** in the album editor, **Password** locks an album. It stays on the Albums page with a lock and no cover photo; visitors enter the password once (remembered for 30 days in that browser). Its photos never show anywhere else on the site, even if starred. Changing the password locks out everyone who used the old one. The resized images themselves are at long random addresses that only appear once the password is entered, but someone who has the password could copy an image's direct address and share it.
- **Light and dark mode:** a toggle in the site and admin headers. It follows the device setting until you pick one, and remembers your choice. Story book pages keep their own paper colour, and PDFs are unaffected.
- **Auto-add by tag** (album editor → Details): category albums like Birds, Landscape or Street can auto-add photos by tag. Photos that already have the tag are added when you set it, and photos tagged later (on their page, in bulk in the library, or by merging tags) are added as they're tagged. A photo you take out stays out unless it's tagged again. Keep the album editor closed while tagging photos elsewhere: its autosave would otherwise save the album without them.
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

Requires Node 20+, pnpm (`npm install -g pnpm`) and Docker Desktop.

```bash
cp .env.example .env
pnpm dlx auth secret                     # copy the value into AUTH_SECRET in .env
pnpm hash-password "your-password"       # paste into ADMIN_PASSWORD_HASH
docker compose up -d                     # Postgres :5432, MinIO :9000 (console :9001)
pnpm install
pnpm exec playwright install chromium    # headless browser for PDF export
pnpm db:migrate
pnpm dev
```

- Site: http://localhost:3000
- Admin: http://localhost:3000/admin
- MinIO console: http://localhost:9001 (minioadmin / minioadmin)

Tests:
- `pnpm test`: unit tests, layout render tests, and one real Chromium PDF render.
- `E2E_ADMIN_PASSWORD=… pnpm e2e`: full browser run against the running dev server (login → upload → album in every layout → book pages → publish → PDF). It creates its own test photos (dated 2001) and album, then deletes them. `pnpm e2e:clean` removes any left behind, and nothing else.

Supported uploads: JPEG, PNG, WebP, TIFF, AVIF. HEIC isn't supported, so export iPhone photos as JPEG.

## Going live (free): Vercel + Neon + Cloudflare R2, admin on your computer

The public site runs on Vercel's free Hobby plan. The admin (uploading, resizing, albums, PDF export) runs on your computer, writing to the same live database and photo storage, so changes appear on the site straight away. Nothing in the cloud resizes photos or runs a browser, which keeps every service within its free tier.

| Part | Where |
|---|---|
| Public site | Vercel Hobby (`<project>.vercel.app`), started with `PUBLIC_ONLY=true`: no admin, login, uploads or PDF pages exist there |
| Database | Neon free plan |
| Resized photos (`variants/`, about 1–1.5 MB per photo) | Cloudflare R2, publicly readable |
| Originals and PDF exports | Your local MinIO (Docker), never uploaded |
| Admin | `pnpm admin:prod` (or `pnpm admin` while changing code) → http://localhost:3001, using `.env.live` |

### One-time setup
1. **Neon:** create a project. Copy two connection strings: the **direct** one (for `.env.live`) and the **pooled** one (host contains `-pooler`, for Vercel).
2. **Cloudflare R2:** create a bucket, then:
   - Under Settings, enable the **Public Development URL** (`https://pub-….r2.dev`). That's `S3_PUBLIC_URL`.
   - Under R2 → Manage API tokens, create a token with **Object Read & Write** on the bucket. That gives the access key ID and secret, and the endpoint `https://<account-id>.r2.cloudflarestorage.com`.
   - No CORS policy is needed: browsers upload originals to your local MinIO, and only the admin server writes to R2.
3. **`.env.live`:** copy `.env.live.example` and fill in the Neon direct URL and the R2 values. Keep the `S3_*` lines identical to `.env`, because originals stay in your local MinIO.
4. **Create the tables and copy your library:**
   ```bash
   docker compose up -d       # local MinIO (originals) must be running
   pnpm admin:migrate         # creates the tables in Neon
   pnpm live:copy             # copies database rows to Neon and resized photos to R2
   ```
   `live:copy` can be re-run. Files already in R2 are skipped, and the database copy won't run twice.
5. **Vercel:** import the GitHub repo (framework: Next.js) and set these environment variables:
   ```
   PUBLIC_ONLY=true
   DATABASE_URL=<Neon pooled URL>&connection_limit=1
   S3_PUBLIC_URL=https://pub-….r2.dev
   SITE_URL=https://<project>.vercel.app
   REVALIDATE_SECRET=<the same value as in .env.live>
   ```
   Don't add `&pgbouncer=true`: Neon's pooler handles Prisma's prepared statements, and the flag only adds three extra round trips to every query.
   No storage keys, `AUTH_SECRET` or admin password go to Vercel. Every push to `main` redeploys automatically.

   The public pages are cached, so most visits never wait for the database. Any change the admin makes to the database (saves, uploads finishing processing, `live:import`) calls the site's `/api/revalidate` a couple of seconds later with `REVALIDATE_SECRET`, which refreshes them. If that call can't get through (say the secret doesn't match), pages still refresh on their own within an hour, and the home page's random photo changes at most once a minute.

### Day to day
Live site: https://chacalikephotography.vercel.app

- **Edit the live site:** `docker compose up -d`, then `pnpm admin:prod`, then sign in at http://localhost:3001/admin. Uploads, edits, favourites and publishing show on the site within a few seconds.
  - `pnpm admin:prod` builds the admin first (a minute or two), then runs it in production mode: every page opens in well under a second. `pnpm admin:start` skips the build and starts the last one in a few seconds (fine if the code hasn't changed since).
  - `pnpm admin:dev` (or `pnpm admin`) starts at once but runs in development mode: each page compiles the first time you open it (5–15 s) and stays slower after that. Use it while changing the code, because it picks up edits without a rebuild.
- **Deploy code changes:** push to `main` on GitHub. Vercel rebuilds and redeploys on its own.
- **Bulk import a folder of folders:** `pnpm live:import "E:\Pictures6\Birds" --skip "Some folder" --publish`. Each subfolder becomes an album ("BurkeLake-Feb28" → "Burke Lake, Feb 28"), with its photos in date order and the album dates taken from the photos. It's safe to re-run: files already in the library are skipped.
- **Experiment safely:** `pnpm dev` (port 3000) still uses `.env` and your local Docker database, so nothing there touches the live site. Run the e2e tests here only, never against the live admin.
- **Database changes:** after pulling a version with new migrations, run `pnpm admin:migrate` before the next Vercel deploy goes out.
- **Back up your originals:** with this setup they exist only on your computer, in the MinIO Docker volume and your own photo folders.
- **Changing keys or passwords:**
  - R2 token: update `PUBLIC_S3_*` in `.env.live` only (Vercel doesn't use it).
  - Neon password: update `DATABASE_URL` in `.env.live` (direct address) **and** in Vercel (pooled `-pooler` address, keeping `&connection_limit=1`), then redeploy on Vercel.
  - Restart `pnpm admin` / `pnpm admin:prod` after editing `.env.live` (`notepad .env.live` opens it).

### Other hosting
The Dockerfile still runs the all-in-one app (admin included) on any server that runs Docker; run `prisma migrate deploy` before starting it. The build pre-renders the public pages, so it needs the database: pass `DATABASE_URL` to `docker build` (for example as a build secret). Set the `S3_*` variables to R2 and leave `PUBLIC_S3_*` unset to keep everything in one bucket.
