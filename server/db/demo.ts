import { inArray } from "drizzle-orm";
import { verifyPassword } from "../auth";
import type { Db } from "./client";
import { users } from "./schema";

/** Password of the seeded demo accounts when SEED_PASSWORD is not set. Public: it is in the source and the docs. */
export const DEFAULT_SEED_PASSWORD = "AlHikmah#2026";

export const DEMO_EMAILS = [
  "developer@pesantren.id", "superadmin@pesantren.id", "branchadmin@pesantren.id", "treasurer@pesantren.id",
  "academic@pesantren.id", "musyrif@pesantren.id", "wali@gmail.com", "azzam@pesantren.id",
];

/** Active seeded accounts that can still sign in with the default demo password (checked before going live). */
export async function demoAccountsWithDefaultPassword(db: Db): Promise<string[]> {
  const rows = await db.select({ email: users.email, hash: users.passwordHash, status: users.status }).from(users).where(inArray(users.email, DEMO_EMAILS));
  const open: string[] = [];
  for (const r of rows) if (r.status === "Aktif" && (await verifyPassword(r.hash, DEFAULT_SEED_PASSWORD))) open.push(r.email);
  return open;
}
