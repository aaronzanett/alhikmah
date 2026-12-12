import { and, asc, eq, ne, sql } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { compress } from "hono/compress";
import { secureHeaders } from "hono/secure-headers";
import { z } from "zod";
import { STAFF_ROLES, type UserRole } from "../src/types/auth";
import { checkCredentials, endSession, hashPassword, requireAuth, startSession, toPublicUser, verifyPassword, type AuthEnv } from "./auth";
import { backupRoutes } from "./backup";
import { pocketRoutes, savingsRoutes } from "./pocket";
import type { BackupStorage } from "./backup-schedule";
import { collectionRoutes } from "./collections";
import { fileRoutes } from "./files";
import { portalRoutes } from "./portal";
import type { PaymentProvider } from "./payments/provider";
import { sandboxProvider } from "./payments/providers/sandbox";
import { paymentRoutes } from "./payments/routes";
import type { Db } from "./db/client";
import { branches, sessions, users } from "./db/schema";
import { admissionRoutes } from "./admissions";
import { notifyRoutes } from "./notify";
import { clientIp, RateLimiter } from "./net";

/** Sign-in attempts per network address: enough for a school behind one router, too few for password guessing. */
// (The test suite signs in hundreds of times from one address, so the limit is lifted there; see net.test.ts.)
const loginLimit = new RateLimiter(process.env.VITEST ? 1e9 : 60, 15 * 60 * 1000);

/** Which roles may sign in through which login page. */
const PORTAL_ROLES: Record<"staff" | "family", UserRole[]> = {
  staff: STAFF_ROLES,
  family: ["guardian", "student"],
};

const loginBody = z.object({
  identifier: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
  portal: z.enum(["staff", "family"]),
});

const LOGIN_ERRORS = {
  invalid: "Email/NIS atau kata sandi salah.",
  // Worded so it does not confirm that the account exists (a locked and an unknown account answer alike).
  locked: "Email/NIS atau kata sandi salah, atau akun dikunci sementara 15 menit karena terlalu banyak percobaan.",
  disabled: "Akun ini dinonaktifkan. Hubungi administrator.",
} as const;

export function createApp(db: Db, opts: { appOrigin: string; extraOrigins?: string[]; paymentProvider?: PaymentProvider; backupStorage?: BackupStorage }) {
  const origins = new Set([opts.appOrigin, ...(opts.extraOrigins ?? [])]);
  const paymentProvider = opts.paymentProvider ?? sandboxProvider();
  const app = new Hono<AuthEnv>().basePath("/api");

  app.use(secureHeaders());
  // Lists are JSON and shrink ~10× with gzip (attendance: ~290 KB → ~25 KB). Images are already compressed.
  const gzip = compress();
  app.use((c, next) => (c.req.path.startsWith("/api/files/") ? next() : gzip(c, next)));
  // An image upload is sent as a data URL (≤ 5 MB file ≈ 6.7 MB of text); older clients may still save inline images.
  const defaultLimit = bodyLimit({ maxSize: 20 * 1024 * 1024, onError: (c) => c.json({ error: "Data terlalu besar (maks. 20 MB)." }, 413) });
  // A full backup carries every module (images included), so restoring one may be larger.
  const restoreLimit = bodyLimit({ maxSize: 300 * 1024 * 1024, onError: (c) => c.json({ error: "File backup terlalu besar (maks. 300 MB)." }, 413) });
  app.use((c, next) => (c.req.path === "/api/backup/restore" ? restoreLimit(c, next) : defaultLimit(c, next)));
  app.use(async (c, next) => {
    c.set("db", db);
    await next();
  });

  // CSRF guard: state-changing requests must come from the app itself as JSON.
  app.use(async (c, next) => {
    // Gateway webhooks come from the provider's servers (no cookies, any body format) and are signature-checked instead.
    const webhook = c.req.path.startsWith("/api/payments/webhooks/");
    if (!webhook && ["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method)) {
      const origin = c.req.header("origin");
      if (origin && !origins.has(origin)) return c.json({ error: "Origin tidak diizinkan." }, 403);
      if (!c.req.header("content-type")?.includes("application/json")) {
        return c.json({ error: "Permintaan harus berformat JSON." }, 415);
      }
    }
    await next();
  });

  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: "Terjadi kesalahan di server." }, 500);
  });

  app.get("/health", async (c) => {
    await db.execute(sql`select 1`);
    return c.json({ ok: true });
  });

  // ─── Auth ───
  app.post("/auth/login", async (c) => {
    const parsed = loginBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Email/NIS dan kata sandi wajib diisi." }, 400);
    const { identifier, password, portal } = parsed.data;
    if (!loginLimit.hit(clientIp(c))) return c.json({ error: "Terlalu banyak percobaan masuk dari jaringan ini. Coba lagi 15 menit lagi." }, 429);

    const result = await checkCredentials(db, identifier, password);
    if (!result.ok) return c.json({ error: LOGIN_ERRORS[result.reason] }, result.reason === "disabled" ? 403 : 401);
    if (!PORTAL_ROLES[portal].includes(result.user.role)) {
      // Same message as a wrong password: don't reveal that the account exists elsewhere.
      return c.json({ error: LOGIN_ERRORS.invalid }, 401);
    }

    await startSession(c, db, result.user.id);
    return c.json({ user: toPublicUser(result.user) });
  });

  app.post("/auth/logout", async (c) => {
    await endSession(c, db);
    return c.json({ ok: true });
  });

  app.get("/auth/me", requireAuth, (c) => c.json({ user: c.var.user }));

  /** Change your own password. Signs out your other sessions and clears "must change password". */
  app.post("/auth/password", requireAuth, async (c) => {
    const parsed = z.object({ current: z.string().min(1).max(200), next: z.string().min(8).max(200) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Isi kata sandi lama dan kata sandi baru (minimal 8 karakter)." }, 400);
    const { current, next } = parsed.data;
    if (current === next) return c.json({ error: "Kata sandi baru harus berbeda dari yang lama." }, 400);
    const [row] = await db.select().from(users).where(eq(users.id, c.var.user.id)).limit(1);
    if (!row || !(await verifyPassword(row.passwordHash, current))) return c.json({ error: "Kata sandi lama salah." }, 403);
    await db.update(users).set({ passwordHash: await hashPassword(next), mustChangePassword: false, updatedAt: new Date() }).where(eq(users.id, row.id));
    await db.delete(sessions).where(and(eq(sessions.userId, row.id), ne(sessions.id, c.var.sessionId)));
    return c.json({ user: toPublicUser({ ...row, mustChangePassword: false }) });
  });

  // ─── Reference data ───
  app.get("/branches", requireAuth, async (c) => {
    const rows = await db.select().from(branches).orderBy(asc(branches.id));
    return c.json({ branches: rows });
  });

  // ─── Module data (see src/lib/collections.ts) ───
  app.route("/collections", collectionRoutes());
  app.route("/portal", portalRoutes());
  app.route("/payments", paymentRoutes(paymentProvider));
  app.route("/backup", backupRoutes(opts.backupStorage ?? { dir: "backups", encryptionKey: "" }));
  app.route("/files", fileRoutes());
  app.route("/notify", notifyRoutes());
  app.route("/pocket", pocketRoutes());
  app.route("/savings", savingsRoutes());
  app.route("/admissions", admissionRoutes(paymentProvider));

  return app;
}
