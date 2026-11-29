# Production image. Based on Playwright's image so headless Chromium (PDF export) works.
# The container keeps nothing on disk: data lives in Postgres (Neon) and object storage (R2),
# so it can be stopped, deleted or moved between hosts freely.

FROM mcr.microsoft.com/playwright:v1.65.1-noble AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# --- Install dependencies -------------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# --- Build ----------------------------------------------------------------------------
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# --- Run ------------------------------------------------------------------------------
FROM base AS run
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Prisma CLI for `prisma migrate deploy` (Fly runs it as the release command).
RUN npm install -g prisma@6.19.3

COPY --from=build --chown=pwuser:pwuser /app/.next/standalone ./
COPY --from=build --chown=pwuser:pwuser /app/.next/static ./.next/static
COPY --from=build --chown=pwuser:pwuser /app/public ./public
COPY --from=build --chown=pwuser:pwuser /app/prisma ./prisma
# Packages Next doesn't trace into the standalone bundle.
COPY --from=build --chown=pwuser:pwuser /app/node_modules/playwright ./node_modules/playwright
COPY --from=build --chown=pwuser:pwuser /app/node_modules/playwright-core ./node_modules/playwright-core
COPY --from=build --chown=pwuser:pwuser /app/node_modules/.prisma ./node_modules/.prisma

USER pwuser
EXPOSE 3000
CMD ["node", "server.js"]
