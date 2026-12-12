/**
 * Seeds reference data and the demo accounts. Safe to run repeatedly (upserts).
 * Usage: npm run db:seed
 *
 * Demo accounts all share SEED_PASSWORD from `.env` (default below, for local development only).
 */
import { sql } from "drizzle-orm";
import { mockBranches } from "../../src/data/mockData";
import { hashPassword } from "../auth";
import { DEFAULT_SEED_PASSWORD } from "./demo";
import { db, pool } from "./client";
import { branches, users } from "./schema";

const DEV_PASSWORD = process.env.SEED_PASSWORD || DEFAULT_SEED_PASSWORD;

export const demoUsers = [
  { name: "Tim Developer", email: "developer@pesantren.id", role: "developer", branchKey: null, avatar: "TD" },
  { name: "Ahmad Fauzan", email: "superadmin@pesantren.id", role: "super_admin", branchKey: null, avatar: "AF" },
  { name: "Budi Santoso", email: "branchadmin@pesantren.id", role: "branch_admin", branchKey: "Cabang 1", avatar: "BS" },
  { name: "Siti Rahayu", email: "treasurer@pesantren.id", role: "treasurer", branchKey: "Pusat", avatar: "SR" },
  { name: "Umar Hadi", email: "academic@pesantren.id", role: "academic_staff", branchKey: "Pusat", avatar: "UH" },
  { name: "Ustadz Hamid", email: "musyrif@pesantren.id", role: "dormitory_supervisor", branchKey: "Pusat", avatar: "UH" },
  { name: "H. Muhammad Ridwan", email: "wali@gmail.com", role: "guardian", branchKey: "Pusat", studentNis: "2024031", avatar: "MR" },
  { name: "Muhammad Azzam Ridwan", email: "azzam@pesantren.id", username: "2024031", role: "student", branchKey: "Pusat", studentNis: "2024031", avatar: "MA" },
] as const;

async function main() {
  // Demo accounts share one known password: never create them on a live server.
  if (process.env.NODE_ENV === "production" && process.env.SEED_ALLOW_PRODUCTION !== "true") {
    throw new Error("Refusing to seed demo accounts with NODE_ENV=production (set SEED_ALLOW_PRODUCTION=true for a demo server).");
  }
  await db
    .insert(branches)
    .values(mockBranches.map((b) => ({ id: b.id, key: b.key, name: b.name, location: b.location, status: b.status })))
    .onConflictDoUpdate({
      target: branches.id,
      set: { key: sql`excluded.key`, name: sql`excluded.name`, location: sql`excluded.location`, status: sql`excluded.status`, updatedAt: sql`now()` },
    });

  const passwordHash = await hashPassword(DEV_PASSWORD);
  for (const u of demoUsers) {
    const values = {
      name: u.name,
      email: u.email,
      username: "username" in u ? u.username : null,
      role: u.role,
      branchKey: u.branchKey,
      studentNis: "studentNis" in u ? u.studentNis : null,
      avatar: u.avatar,
      passwordHash,
    };
    // Unique index is on lower(email), so upsert by hand instead of ON CONFLICT (email).
    const updated = await db
      .update(users)
      .set({ ...values, failedLogins: 0, lockedUntil: null, updatedAt: new Date() })
      .where(sql`lower(${users.email}) = lower(${u.email})`)
      .returning({ id: users.id });
    if (updated.length === 0) await db.insert(users).values(values);
  }

  console.warn(`Seeded ${mockBranches.length} branches and ${demoUsers.length} demo accounts.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
