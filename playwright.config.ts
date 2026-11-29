import { defineConfig } from "@playwright/test";

// End-to-end smoke test against a running app (npm run dev, plus docker compose up -d).
// Needs E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (your admin login). See e2e/smoke.spec.ts.
export default defineConfig({
  testDir: "e2e",
  timeout: 240_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
