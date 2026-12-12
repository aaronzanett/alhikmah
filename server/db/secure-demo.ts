import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { hashPassword, verifyPassword } from "../auth";
import { db, pool } from "./client";
import { DEFAULT_SEED_PASSWORD, DEMO_EMAILS } from "./demo";
import { sessions, users } from "./schema";

/*
 * Run once on a database that is going live (`npm run db:secure-demo`, with DATABASE_URL pointing at it).
 * Every seeded demo account that still has the public default password gets a new random temporary password,
 * printed once in this terminal. The account must choose its own password at its next sign-in, and its open
 * sessions are ended. Accounts whose password was already changed are left alone.
 */

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const newPassword = () => Array.from(randomBytes(16), (b) => alphabet[b % alphabet.length]).join("");

const rows = await db.select({ id: users.id, email: users.email, hash: users.passwordHash }).from(users).where(inArray(users.email, DEMO_EMAILS));
const changed: { email: string; password: string }[] = [];
for (const r of rows) {
  if (!(await verifyPassword(r.hash, DEFAULT_SEED_PASSWORD))) continue;
  const password = newPassword();
  await db.update(users).set({ passwordHash: await hashPassword(password), mustChangePassword: true }).where(eq(users.id, r.id));
  await db.delete(sessions).where(eq(sessions.userId, r.id));
  changed.push({ email: r.email ?? r.id, password });
}

if (changed.length) {
  console.warn("New temporary passwords (shown once; each account must set its own password at the next sign-in):\n");
  for (const c of changed) console.warn(`  ${c.email.padEnd(28)} ${c.password}`);
  console.warn("\nKeep them somewhere safe, or disable accounts you do not need in Pengguna.");
} else {
  console.warn("No demo account uses the default password. Nothing changed.");
}
await pool.end();
