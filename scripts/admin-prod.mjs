// Runs the live admin as a production build: `pnpm admin:prod`.
//
// Much faster than `pnpm admin` (the development server): pages don't compile the first
// time you open them, and React runs without its development checks. The catch is that it
// builds first (a minute or two), so code changes only show after you run it again.
// `pnpm admin:start` (this with --no-build) starts the last build straight away.
//
// It's started with .env.live loaded (see package.json) and builds into its own folder,
// so it never touches the development servers' `.next` and `.next-live` folders.
import { spawnSync } from "node:child_process";

const next = "node_modules/next/dist/bin/next";
const env = {
  ...process.env,
  NEXT_DIST_DIR: ".next-admin",
  // Auth.js only accepts sign-ins on a host it's told to trust once it runs in production
  // mode. This server only listens on your own computer.
  AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST ?? "true",
};
const port = process.env.PORT || "3001";

function run(args) {
  const { status } = spawnSync(process.execPath, [next, ...args], { env, stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
}

if (!process.argv.includes("--no-build")) run(["build"]);
run(["start", "-p", port]);
