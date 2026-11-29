# ChacaLikesPhotography

A photography portfolio. You upload photos and they're organized automatically by capture date. You build albums with preset, custom-grid or story layouts, and you can export albums to print-ready PDFs.

Stack: Next.js 15 · TypeScript · Tailwind · Prisma/Postgres · S3-compatible storage (MinIO locally, Cloudflare R2 in production) · Auth.js.

## Local setup

Requires Node 20+ and Docker Desktop.

```bash
cp .env.example .env
npx auth secret                          # writes AUTH_SECRET into .env.local, or copy it into .env
npm run hash-password -- "your-password" # paste into ADMIN_PASSWORD_HASH (single-quoted)
docker compose up -d                     # Postgres :5432, MinIO :9000 (console :9001)
npm install
npm run db:migrate
npm run dev
```

- Site: http://localhost:3000
- Admin: http://localhost:3000/admin
- MinIO console: http://localhost:9001 (minioadmin / minioadmin)
