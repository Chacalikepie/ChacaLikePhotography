import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  css: { postcss: {} }, // tests don't need the app's Tailwind PostCSS setup
  // Compile JSX for tests (tsconfig keeps it as-is for Next). Vite 8 uses Oxc instead of esbuild.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
});
