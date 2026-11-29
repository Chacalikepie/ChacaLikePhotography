import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  // Native/heavy server packages are loaded from node_modules instead of being bundled.
  serverExternalPackages: ["sharp", "playwright", "pdf-lib"],
  experimental: {
    // Allow large-ish server action payloads (album saves with many blocks).
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
