import { createHmac, timingSafeEqual } from "node:crypto";

// The headless browser isn't logged in, so the print route accepts a short-lived signed
// token for one export instead. This also lets unpublished albums be exported.

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(`print:${payload}`).digest("base64url");

export function createPrintToken(exportId: string, ttlMs = 10 * 60_000): string {
  const payload = `${exportId}.${Date.now() + ttlMs}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyPrintToken(token: string | undefined, exportId: string): boolean {
  if (!token) return false;
  const [id, exp, sig] = token.split(".");
  if (id !== exportId || !exp || !sig || Number(exp) < Date.now()) return false;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
