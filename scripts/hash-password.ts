// Usage: npm run hash-password -- "your-password"
// Paste the output into ADMIN_PASSWORD_HASH in .env (wrap it in single quotes: it contains $).
import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run hash-password -- "your-password"');
  process.exit(1);
}
console.log(bcrypt.hashSync(password, 12));
