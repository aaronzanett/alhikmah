import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, gt, lt, or, sql } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { hasPermission, type Permission, type User } from "../src/types/auth";
import type { Db } from "./db/client";
import { sessions, users, type UserRow } from "./db/schema";
import { env, isProd } from "./env";

/** Same limits the frontend used for its local session. */
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;
export const SESSION_COOKIE = "alh_session";

export const hashPassword = (password: string) => hash(password);
export const verifyPassword = (passwordHash: string, password: string) => verify(passwordHash, password).catch(() => false);

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Shape the frontend already uses for `useAuth().user`. */
export function toPublicUser(u: UserRow): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    branchId: u.branchKey ?? undefined,
    studentId: u.studentNis ?? undefined,
    avatar: u.avatar ?? undefined,
    ...(u.mustChangePassword ? { mustChangePassword: true } : {}),
  };
}

export type AuthEnv = { Variables: { user: User; sessionId: string; db: Db } };

// A dummy hash so unknown accounts take as long to reject as wrong passwords.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("not-a-real-password"));

export type LoginResult = { ok: true; user: UserRow } | { ok: false; reason: "invalid" | "locked" | "disabled" };

/** Checks credentials by email or username, with lockout after repeated failures. */
export async function checkCredentials(db: Db, identifier: string, password: string): Promise<LoginResult> {
  const id = identifier.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(sql`lower(${users.email})`, id), eq(sql`lower(${users.username})`, id)))
    .limit(1);

  if (!user) {
    await verifyPassword(await getDummyHash(), password);
    return { ok: false, reason: "invalid" };
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    // Same work and same answer as a wrong password, so a lock does not confirm that the account exists.
    await verifyPassword(await getDummyHash(), password);
    return { ok: false, reason: "locked" };
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    // Counted in the database in one statement, so parallel guesses cannot all read the same old count.
    const [{ failed }] = await db
      .update(users)
      .set({ failedLogins: sql`${users.failedLogins} + 1` })
      .where(eq(users.id, user.id))
      .returning({ failed: users.failedLogins });
    if (failed >= MAX_FAILED_LOGINS) {
      await db.update(users).set({ failedLogins: 0, lockedUntil: new Date(Date.now() + LOCKOUT_MS) }).where(eq(users.id, user.id));
      return { ok: false, reason: "locked" };
    }
    return { ok: false, reason: "invalid" };
  }
  if (user.status !== "Aktif") return { ok: false, reason: "disabled" };

  await db.update(users).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(users.id, user.id));
  return { ok: true, user };
}

export async function startSession(c: Context, db: Db, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await db.insert(sessions).values({
    id: sha256(token),
    userId,
    expiresAt: new Date(now + SESSION_TTL_MS),
    lastActiveAt: new Date(now),
    ip: c.req.header("x-forwarded-for") ?? null,
    userAgent: c.req.header("user-agent")?.slice(0, 300) ?? null,
  });
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    // Secure whenever the site is served over HTTPS, even if NODE_ENV was left unset.
    secure: isProd || env.APP_ORIGIN.startsWith("https://"),
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession(c: Context, db: Db) {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

/** Resolves the cookie to a live session + active user, refreshing its idle timer. */
export async function readSession(db: Db, token: string | undefined) {
  if (!token) return null;
  const id = sha256(token);
  const now = new Date();
  const idleCutoff = new Date(now.getTime() - IDLE_TIMEOUT_MS);
  const [row] = await db
    .select({ user: users, sessionId: sessions.id, lastActiveAt: sessions.lastActiveAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, now), gt(sessions.lastActiveAt, idleCutoff)))
    .limit(1);
  if (!row || row.user.status !== "Aktif") return null;
  // Touch at most once a minute to avoid a write on every request.
  if (now.getTime() - row.lastActiveAt.getTime() > 60_000) {
    await db.update(sessions).set({ lastActiveAt: now }).where(eq(sessions.id, id));
  }
  return { user: row.user, sessionId: id };
}

export async function purgeExpiredSessions(db: Db) {
  const idleCutoff = new Date(Date.now() - IDLE_TIMEOUT_MS);
  await db.delete(sessions).where(or(lt(sessions.expiresAt, new Date()), lt(sessions.lastActiveAt, idleCutoff)));
}

/** Rejects the request with 401 unless it carries a valid session. */
export const requireAuth: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const session = await readSession(c.var.db, getCookie(c, SESSION_COOKIE));
  if (!session) {
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ error: "Sesi berakhir. Silakan masuk kembali." }, 401);
  }
  c.set("user", toPublicUser(session.user));
  c.set("sessionId", session.sessionId);
  // An account sent to someone with a temporary password may only change it (or sign out) until it has done so.
  if (session.user.mustChangePassword && !PASSWORD_CHANGE_PATHS.some((p) => c.req.path.endsWith(p))) {
    return c.json({ error: "Ganti kata sandi sementara Anda terlebih dahulu.", code: "password_change_required" }, 403);
  }
  await next();
};
const PASSWORD_CHANGE_PATHS = ["/auth/me", "/auth/password", "/auth/logout"];

/** Use after `requireAuth`: 403 unless the user's role has every listed permission. */
export const requirePermission =
  (...perms: Permission[]): MiddlewareHandler<AuthEnv> =>
  async (c, next) => {
    const user = c.var.user;
    if (!user || !perms.every((p) => hasPermission(user.role, p))) {
      return c.json({ error: "Anda tidak memiliki akses untuk tindakan ini." }, 403);
    }
    await next();
  };
