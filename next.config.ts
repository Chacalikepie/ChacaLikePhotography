import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile). Vercel builds its own.
  output: process.env.VERCEL ? undefined : "standalone",
  // `npm run admin` (the live admin on your computer) builds into its own folder, so it can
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
