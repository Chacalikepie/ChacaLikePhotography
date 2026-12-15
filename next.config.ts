import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle, only for the Docker image (the Dockerfile sets NEXT_STANDALONE).
  // Off elsewhere: Vercel builds its own, and on Windows it needs symlink rights with pnpm.
  output: process.env.NEXT_STANDALONE ? "standalone" : undefined,
  // `pnpm admin` (the live admin on your computer) builds into its own folder, so it can
  // run alongside the local development server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Native/heavy server packages are loaded from node_modules instead of being bundled.
  serverExternalPackages: ["sharp", "playwright", "pdf-lib"],
  // The Photos page became Favorites, and the Timeline was folded into it (its ?year= works there too).
  async redirects() {
    return [
      { source: "/photos", destination: "/favorites", permanent: true },
      { source: "/timeline", destination: "/favorites", permanent: true },
    ];
  },
  experimental: {
    // Allow large-ish server action payloads (album saves with many blocks).
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
