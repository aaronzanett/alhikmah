import { and, asc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { GLOBAL_ROLES, type User, type UserRole } from "../src/types/auth";
import { hashPassword } from "./auth";
import type { Db } from "./db/client";
import { branches, sessions, users, USER_ROLES } from "./db/schema";

/**
 * Modules that live in their own tables rather than `records` (branches, user accounts), exposed through the same
 * `/api/collections/:key` contract so the pages use them like any other store.
 */
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Json = Record<string, unknown>;
export interface SyncBody {
  upsert: Json[];
  delete: string[];
}

export class TableError extends Error {
  constructor(message: string, public status: 400 | 403 | 409 = 403) {
    super(message);
  }
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const isGlobal = (u: User) => GLOBAL_ROLES.includes(u.role);

// ─── Branches ───

export async function listBranches(db: Db) {
  const rows = await db.select().from(branches).orderBy(asc(branches.id));
  return rows.map((b) => ({ id: b.id, key: b.key, name: b.name, location: b.location, status: b.status }));
}

export async function syncBranches(tx: Tx, user: User, body: SyncBody) {
  if (!isGlobal(user)) throw new TableError("Hanya Super Admin yang dapat mengubah data cabang.");
  for (const item of body.upsert) {
    const id = str(item.id);
    const name = str(item.name);
    const key = str(item.key) || name;
    const status = str(item.status) || "Aktif";
    if (!id || !name) throw new TableError("Nama cabang wajib diisi.", 400);
    if (!["Aktif", "Nonaktif"].includes(status)) throw new TableError("Status cabang tidak valid.", 400);
    const values = { id, key, name, location: str(item.location), status, updatedAt: new Date() };
    await tx.insert(branches).values(values).onConflictDoUpdate({ target: branches.id, set: values });
  }
  if (body.delete.length) {
    // A branch that still has accounts or data must be deactivated instead.
    const keys = (await tx.select({ key: branches.key }).from(branches).where(inArray(branches.id, body.delete))).map((b) => b.key);
    if (keys.length) {
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(users).where(inArray(users.branchKey, keys));
      const [{ m }] = await tx.execute<{ m: number }>(sql`select count(*)::int as m from records where branch_key in ${keys}`).then((r) => r.rows);
      if (n > 0 || m > 0) throw new TableError("Cabang masih memiliki akun atau data. Nonaktifkan cabang ini, jangan dihapus.", 409);
    }
    await tx.delete(branches).where(inArray(branches.id, body.delete));
  }
}

// ─── User accounts ───

const ROLE_LABELS: Record<UserRole, string> = {
  developer: "Developer",
  super_admin: "Super Admin",
  branch_admin: "Admin Cabang",
  treasurer: "Bendahara",
  academic_staff: "Staff Akademik",
  dormitory_supervisor: "Musyrif Asrama",
  guardian: "Wali Santri",
  student: "Santri",
};
const roleFrom = (v: unknown): UserRole | null => {
  const s = str(v);
  if ((USER_ROLES as readonly string[]).includes(s)) return s as UserRole;
  const byLabel = Object.entries(ROLE_LABELS).find(([, label]) => label.toLowerCase() === s.toLowerCase());
  return (byLabel?.[0] as UserRole) ?? null;
};

/** Accounts as the Users page shows them. Password hashes never leave the server. */
export async function listUsers(db: Db, viewer: User) {
  const rows = await db
    .select()
    .from(users)
    // Developer accounts are visible to developers only, so no one else can reset or disable them.
    .where(and(isGlobal(viewer) ? undefined : eq(users.branchKey, viewer.branchId ?? ""), viewer.role === "developer" ? undefined : ne(users.role, "developer")))
    .orderBy(asc(users.createdAt));
  return rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    username: u.username ?? "",
    role: u.role,
    branch: u.branchKey ?? "",
    studentNis: u.studentNis ?? "",
    status: u.status,
    lastLogin: u.lastLoginAt ? u.lastLoginAt.toISOString().slice(0, 16).replace("T", " ") : "",
    password: "",
  }));
}

export async function syncUsers(tx: Tx, viewer: User, body: SyncBody) {
  const global = isGlobal(viewer);
  const ids = [...body.upsert.map((u) => str(u.id)), ...body.delete].filter(Boolean);
  const existing = new Map(ids.length ? (await tx.select().from(users).where(inArray(users.id, ids.filter(isUuid)))).map((u) => [u.id, u]) : []);
  const inScope = (branch: string | null) => global || branch === (viewer.branchId ?? null);

  for (const id of body.delete) {
    const u = existing.get(id);
    if (!u) continue;
    if (u.id === viewer.id) throw new TableError("Anda tidak dapat menghapus akun Anda sendiri.");
    if (!inScope(u.branchKey)) throw new TableError("Akun ini milik cabang lain.");
    if (u.role === "super_admin" && !global) throw new TableError("Hanya Super Admin yang dapat menghapus Super Admin.");
    if (u.role === "developer" && viewer.role !== "developer") throw new TableError("Akun Developer hanya dapat dikelola oleh Developer.");
  }
  const deletable = body.delete.filter((id) => existing.has(id));
  if (deletable.length) await tx.delete(users).where(inArray(users.id, deletable));

  for (const item of body.upsert) {
    const prev = existing.get(str(item.id));
    const name = str(item.name);
    const email = str(item.email).toLowerCase();
    const role = roleFrom(item.role);
    const branchKey = str(item.branch) || null;
    const status = str(item.status) || "Aktif";
    const password = typeof item.password === "string" ? item.password : "";
    if (!name || !email || !email.includes("@")) throw new TableError("Nama dan email yang valid wajib diisi.", 400);
    if (!role) throw new TableError("Peran akun tidak valid.", 400);
    if (!["Aktif", "Nonaktif"].includes(status)) throw new TableError("Status akun tidak valid.", 400);
    if (role === "super_admin" && !global) throw new TableError("Hanya Super Admin yang dapat membuat Super Admin.");
    if ((role === "developer" || prev?.role === "developer") && viewer.role !== "developer") throw new TableError("Akun Developer hanya dapat dikelola oleh Developer.");
    const globalRole = role === "super_admin" || role === "developer";
    if (!globalRole && !branchKey) throw new TableError("Pilih cabang untuk akun ini.", 400);
    if (!inScope(branchKey) || (prev && !inScope(prev.branchKey))) throw new TableError("Anda hanya dapat mengelola akun di cabang Anda.");
    if (password && password.length < 8) throw new TableError("Kata sandi minimal 8 karakter.", 400);
    if (!prev && !password) throw new TableError("Kata sandi wajib diisi untuk akun baru.", 400);
    if (prev?.id === viewer.id && (role !== prev.role || status !== "Aktif")) {
      throw new TableError("Anda tidak dapat mengubah peran atau menonaktifkan akun Anda sendiri.");
    }

    const [dup] = await tx
      .select({ id: users.id })
      .from(users)
      .where(prev ? and(sql`lower(${users.email}) = ${email}`, ne(users.id, prev.id)) : sql`lower(${users.email}) = ${email}`)
      .limit(1);
    if (dup) throw new TableError("Email ini sudah dipakai akun lain.", 409);
    // Sign-in accepts an email or a username, so neither may equal another account's email or username.
    const username = str(item.username).toLowerCase();
    const clash = await tx
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          prev ? ne(users.id, prev.id) : sql`true`,
          or(
            sql`lower(${users.username}) = ${email}`,
            ...(username ? [sql`lower(${users.email}) = ${username}`, sql`lower(${users.username}) = ${username}`] : []),
          ),
        ),
      )
      .limit(1);
    if (clash.length) throw new TableError("Email atau username ini sudah dipakai sebagai login akun lain.", 409);

    const values = {
      name,
      email,
      username: str(item.username) || null,
      role,
      branchKey: globalRole ? null : branchKey,
      studentNis: str(item.studentNis) || null,
      status,
      avatar: name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
      updatedAt: new Date(),
      // A password set by an administrator is temporary: the owner replaces it at first sign-in.
      ...(password ? { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null, mustChangePassword: prev?.id !== viewer.id } : {}),
    };
    if (prev) {
      await tx.update(users).set(values).where(eq(users.id, prev.id));
      // Changing the password, role or status signs that account out everywhere.
      if (password || role !== prev.role || status !== prev.status) await tx.delete(sessions).where(eq(sessions.userId, prev.id));
    } else {
      await tx.insert(users).values({ ...values, passwordHash: values.passwordHash ?? (await hashPassword(password)) });
    }
  }
}

function isUuid(s: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
