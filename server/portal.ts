import { eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { requireAuth, type AuthEnv } from "./auth";
import { records } from "./db/schema";

/**
 * Figures the wali/santri portals need that depend on other santri's data (class rank), computed on the server so
 * the portal never receives anyone else's grades.
 */
export function portalRoutes() {
  const app = new Hono<AuthEnv>();

  app.get("/grade-summary", requireAuth, async (c) => {
    const user = c.var.user;
    const nis = user.studentId;
    if (!nis || (user.role !== "guardian" && user.role !== "student")) return c.json({ error: "Hanya untuk akun wali/santri." }, 403);

    // Average score per santri per semester, with each santri's class.
    const rows = await c.var.db
      .select({
        nis: records.nis,
        semester: sql<string>`${records.data}->>'semester'`,
        className: sql<string>`max(${records.data}->>'class')`,
        avg: sql<number>`avg((${records.data}->>'score')::numeric)::float`,
      })
      .from(records)
      .where(eq(records.collection, "grades"))
      .groupBy(records.nis, sql`${records.data}->>'semester'`);

    const level = (cls: string) => cls.split(/[-\s]/)[0];
    const semesters: Record<string, { rank: number; totalClass: number; parallel: number; totalParallel: number; average: number }> = {};
    for (const mine of rows.filter((r) => r.nis === nis)) {
      const peers = rows.filter((r) => r.semester === mine.semester && r.nis);
      const classPeers = peers.filter((r) => r.className === mine.className);
      const levelPeers = peers.filter((r) => level(r.className) === level(mine.className));
      const rankIn = (list: typeof rows) => 1 + list.filter((r) => r.avg > mine.avg).length;
      semesters[mine.semester] = {
        rank: rankIn(classPeers),
        totalClass: classPeers.length,
        parallel: rankIn(levelPeers),
        totalParallel: levelPeers.length,
        average: Math.round(mine.avg * 10) / 10,
      };
    }
    return c.json({ semesters });
  });

  return app;
}
