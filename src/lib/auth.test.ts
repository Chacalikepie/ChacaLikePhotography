import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";

// auth.ts imports next-auth, which needs Next's server runtime; only the helper is under test.
vi.mock("next-auth", () => ({ default: () => ({ handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }) }));
vi.mock("next-auth/providers/credentials", () => ({ default: () => ({}) }));

const { adminPasswordHash } = await import("./auth");

describe("adminPasswordHash", () => {
  const raw = bcrypt.hashSync("secret", 4);

  it("decodes the base64 form printed by hash-password", () => {
    const hash = adminPasswordHash(Buffer.from(raw).toString("base64"));
    expect(hash).toBe(raw);
    expect(bcrypt.compareSync("secret", hash!)).toBe(true);
  });

  it("accepts a raw bcrypt hash", () => {
    expect(adminPasswordHash(raw)).toBe(raw);
  });

  it("rejects empty or garbage values", () => {
    expect(adminPasswordHash(undefined)).toBeNull();
    expect(adminPasswordHash("")).toBeNull();
    expect(adminPasswordHash(".OLsNkUp-mangled")).toBeNull();
  });
});
