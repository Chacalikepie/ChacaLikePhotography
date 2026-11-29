// Usage: npm run hash-password -- "your-password"
// Paste the output into ADMIN_PASSWORD_HASH in .env (or `fly secrets set`).
//
// The bcrypt hash is printed base64-encoded because a raw hash ($2a$12$…) gets mangled by
// Next.js's .env loader, which expands anything starting with $ as a variable.
import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run hash-password -- "your-password"');
  process.exit(1);
}
console.log(Buffer.from(bcrypt.hashSync(password, 12)).toString("base64"));
