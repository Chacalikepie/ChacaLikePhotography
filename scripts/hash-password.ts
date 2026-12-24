// Usage: pnpm run hash-password 'your-password'
// Paste the output into ADMIN_PASSWORD_HASH in .env / .env.live. Single quotes stop the shell expanding $ and !.
//
// The bcrypt hash is printed base64-encoded because a raw hash ($2a$12$…) gets mangled by
// Next.js's .env loader, which expands anything starting with $ as a variable.
import bcrypt from "bcryptjs";

// pnpm (unlike npm) forwards the `--` separator to the script, so skip it.
const args = process.argv.slice(2);
const password = args[0] === "--" ? args[1] : args[0];
if (!password) {
  console.error("Usage: pnpm run hash-password 'your-password'");
  process.exit(1);
}
console.log(Buffer.from(bcrypt.hashSync(password, 12)).toString("base64"));
