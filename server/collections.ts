import { and, asc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { z } from "zod";
import { getCollectionRule, idKeyOf, type CollectionRule } from "../src/lib/collections";
import { GLOBAL_ROLES, hasAnyPermission, roleDisplayNames, type User } from "../src/types/auth";
import { readSession, SESSION_COOKIE, toPublicUser, type AuthEnv } from "./auth";
import type { Db } from "./db/client";
import { records } from "./db/schema";
import { listBranches, listUsers, syncBranches, syncUsers, TableError } from "./tables";
import { registrationFeeAmount } from "./payments/service";
import { cascadeRename, deriveLinks } from "./links";
import { clientIp, RateLimiter } from "./net";

export const DOC_ID = "_doc";
const FAMILY_ROLES = new Set(["guardian", "student"]);
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Json = Record<string, unknown>;

const isFamily = (u: User) => FAMILY_ROLES.has(u.role);
/** The family rule that applies to this account: guardian-only rules do not exist for santri accounts. */
const familyRule = (rule: CollectionRule, u: User) => (rule.family && (!rule.family.guardianOnly || u.role === "guardian") ? rule.family : undefined);
const isGlobal = (u: User) => GLOBAL_ROLES.includes(u.role);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

// ─── Scope columns ───

/** Looks up santri by NIS or name in the `students` collection (for rows that only carry one of them). */
export interface StudentLookup {
  byNis: (nis: string) => Promise<{ nis: string; branch: string | null } | null>;
  byName: (name: string) => Promise<{ nis: string; branch: string | null } | null>;
  threadNis: (threadId: string) => Promise<string | null>;
}

export function dbStudentLookup(db: Db | Tx): StudentLookup {
  const find = async (where: SQL) => {
    const [row] = await db.select({ nis: records.nis, branch: records.branchKey }).from(records).where(and(eq(records.collection, "students"), where)).limit(1);
    return row?.nis ? { nis: row.nis, branch: row.branch } : null;
  };
  return {
    byNis: (nis) => find(eq(records.nis, nis)),
    byName: (name) => find(sql`lower(${records.data}->>'name') = lower(${name})`),
    threadNis: async (threadId) => {
      const [row] = await db.select({ nis: records.nis }).from(records).where(and(eq(records.collection, "chat_threads"), eq(records.id, threadId))).limit(1);
      return row?.nis ?? null;
    },
  };
}

/** Works out which branch and santri a record belongs to, so access can be checked with plain columns. */
export async function deriveScope(collection: string, data: Json, lookup: StudentLookup): Promise<{ branchKey: string | null; nis: string | null }> {
  let nis = str(data.nis);
  let branch = str(data.branch);
  if (branch === "all") branch = null;

  // A chat message belongs to its thread's santri, whatever the message itself claims.
  if (collection === "chat_messages") {
    const threadId = str(data.threadId);
    nis = threadId ? await lookup.threadNis(threadId) : null;
  }
  if (!nis && !["students", "teachers", "guardians"].includes(collection)) {
    const name = str(data.student) ?? str(data.subject) ?? (collection === "savings" ? str(data.name) : null);
    if (name) nis = (await lookup.byName(name))?.nis ?? null;
  }
  // A row about a santri belongs to the santri's branch: a branch sent by the client cannot move it elsewhere.
  if (nis && collection !== "students") {
    const student = await lookup.byNis(nis);
    if (student) branch = student.branch;
  }
  return { branchKey: branch, nis };
}

// ─── Access ───

function canStaffRead(rule: CollectionRule, user: User) {
  if (rule.read === "public" || rule.read === "staff") return true;
  return hasAnyPermission(user.role, rule.read);
}

/** SQL filter for rows the user may see, or null when the collection is off-limits. */
function readFilter(rule: CollectionRule, user: User | null): SQL | null | "all" {
  if (rule.read === "public") {
    // Drafts stay hidden from everyone who cannot edit the module.
    const editor = user && !isFamily(user) && hasAnyPermission(user.role, rule.write);
    return rule.publicStatus && !editor ? inArray(sql`coalesce(${records.data}->>'status', ${records.data}->>'isActive')`, rule.publicStatus) : "all";
  }
  if (!user) return null;
  if (isFamily(user)) {
    const scope = familyRule(rule, user)?.read;
    const nis = user.studentId ?? "";
    if (scope === "all") return "all";
    if (scope === "nis") return eq(records.nis, nis);
    if (scope === "branch") return or(isNull(records.branchKey), eq(records.branchKey, user.branchId ?? ""))!;
    if (scope === "thread") {
      return sql`${records.data}->>'threadId' in (select id from records where collection = 'chat_threads' and nis = ${nis})`;
    }
    return null;
  }
  if (!canStaffRead(rule, user)) return null;
  if (isGlobal(user)) return "all";
  return or(isNull(records.branchKey), eq(records.branchKey, user.branchId ?? ""))!;
}

const syncBody = z.object({
  upsert: z.array(z.record(z.string(), z.unknown())).max(5000).default([]),
  delete: z.array(z.string().min(1).max(200)).max(5000).default([]),
  order: z.array(z.string().min(1).max(200)).max(20000).optional(),
});
const docBody = z.object({ doc: z.record(z.string(), z.unknown()) });

class Forbidden extends Error {}

/**
 * The signed-in user, null for a visitor, or "change" for an account that must first replace its temporary
 * password (it may not read or write anything until then, same as requireAuth).
 */
async function optionalUser(db: Db, token: string | undefined): Promise<User | null | "change"> {
  const session = await readSession(db, token);
  if (!session) return null;
  return session.user.mustChangePassword ? "change" : toPublicUser(session.user);
}
const PASSWORD_CHANGE = { error: "Ganti kata sandi sementara Anda terlebih dahulu.", code: "password_change_required" };

export function collectionRoutes() {
  const app = new Hono<AuthEnv>();

  app.get("/:key", async (c) => {
    const key = c.req.param("key");
    const rule = getCollectionRule(key);
    if (!rule) return c.json({ error: "Modul tidak dikenal." }, 404);
    const user = await optionalUser(c.var.db, getCookie(c, SESSION_COOKIE));
    if (user === "change") return c.json(PASSWORD_CHANGE, 403);
    const filter = readFilter(rule, user);
    if (filter === null) return c.json({ error: user ? "Anda tidak memiliki akses ke data ini." : "Silakan masuk terlebih dahulu." }, user ? 403 : 401);

    const db = c.var.db;
    if (rule.table === "branches") return c.json({ items: await listBranches(db) });
    if (rule.table === "users") return c.json({ items: await listUsers(db, user!) });
    let where = filter === "all" ? eq(records.collection, key) : and(eq(records.collection, key), filter);
    if (rule.recentDays) {
      const since = new Date(Date.now() - rule.recentDays.days * 86_400_000).toISOString().slice(0, 10);
      where = and(where, sql`coalesce(${records.data}->>${rule.recentDays.field}, '9999') >= ${since}`);
    }
    const rows = await db.select({ id: records.id, data: records.data }).from(records).where(where).orderBy(asc(records.position), asc(records.createdAt));
    if (rule.kind === "doc") return c.json({ doc: rows.find((r) => r.id === DOC_ID)?.data ?? null });
    return c.json({ items: rows.map((r) => r.data) });
  });

  app.put("/:key/doc", async (c) => {
    const key = c.req.param("key");
    const rule = getCollectionRule(key);
    if (!rule || rule.kind !== "doc") return c.json({ error: "Modul tidak dikenal." }, 404);
    const user = await optionalUser(c.var.db, getCookie(c, SESSION_COOKIE));
    if (user === "change") return c.json(PASSWORD_CHANGE, 403);
    if (!user) return c.json({ error: "Sesi berakhir. Silakan masuk kembali." }, 401);
    if (isFamily(user) || !hasAnyPermission(user.role, rule.write)) return c.json({ error: "Anda tidak memiliki akses untuk mengubah data ini." }, 403);
    const parsed = docBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Data tidak valid." }, 400);

    await c.var.db
      .insert(records)
      .values({ collection: key, id: DOC_ID, data: parsed.data.doc, updatedBy: user.id })
      .onConflictDoUpdate({ target: [records.collection, records.id], set: { data: parsed.data.doc, updatedAt: sql`now()`, updatedBy: user.id } });
    return c.json({ ok: true });
  });

  app.post("/:key/sync", async (c) => {
    const key = c.req.param("key");
    const rule = getCollectionRule(key);
    if (!rule || rule.kind === "doc") return c.json({ error: "Modul tidak dikenal." }, 404);
    const user = await optionalUser(c.var.db, getCookie(c, SESSION_COOKIE));
    if (user === "change") return c.json(PASSWORD_CHANGE, 403);
    // Visitors are checked before their body is read, so a flood of large anonymous requests costs nothing.
    if (!user) {
      if (!rule.publicCreate) return c.json({ error: "Sesi berakhir. Silakan masuk kembali." }, 401);
      if (Number(c.req.header("content-length") ?? 0) > 4 * 1024 * 1024) return c.json({ error: "Formulir terlalu besar." }, 413);
      if (!publicLimit.hit(`${key}:${clientIp(c)}`)) return c.json({ error: "Terlalu banyak pengiriman. Coba lagi beberapa menit lagi." }, 429);
    }
    const parsed = syncBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Data tidak valid." }, 400);

    try {
      await c.var.db.transaction(async (tx) => {
        if (rule.table) {
          if (!user || isFamily(user) || !hasAnyPermission(user.role, rule.write)) throw new Forbidden("Anda tidak memiliki akses untuk mengubah data ini.");
          return rule.table === "branches" ? syncBranches(tx, user, parsed.data) : syncUsers(tx, user, parsed.data);
        }
        const canWrite = user && (isFamily(user) ? !!familyRule(rule, user)?.write : hasAnyPermission(user.role, rule.write));
        if (!canWrite && rule.publicCreate) return applyPublicCreate(tx, key, rule, parsed.data);
        return applySync(tx, key, rule, user!, parsed.data);
      });
    } catch (e) {
      if (e instanceof Forbidden) return c.json({ error: e.message }, 403);
      if (e instanceof TableError) return c.json({ error: e.message }, e.status);
      throw e;
    }
    return c.json({ ok: true });
  });

  return app;
}

// ─── Website form submissions (no account) ───

/** At most 5 submissions per form per visitor (network address) every 10 minutes. */
const publicLimit = new RateLimiter(5, 10 * 60 * 1000);
/** Registration numbers are PSB-<year>-<6+ random characters> (RegistrationForm), so they cannot be guessed or claimed. */
const REGISTRATION_ID = /^PSB-\d{4}-[A-Z0-9]{6,12}$/;

async function applyPublicCreate(tx: Tx, key: string, rule: CollectionRule, body: z.infer<typeof syncBody>) {
  if (body.delete.length || body.order?.length || body.upsert.length !== 1) throw new Forbidden("Kirim satu formulir dalam satu waktu.");
  const item = body.upsert[0];
  const id = String(item[idKeyOf(rule)] ?? "").trim();
  if (!id || id.length > 200) throw new Forbidden("Formulir tidak valid.");
  if (key === "registrations" && !REGISTRATION_ID.test(id)) throw new Forbidden("Nomor pendaftaran tidak valid. Muat ulang halaman lalu kirim lagi.");
  if (JSON.stringify(item).length > 3 * 1024 * 1024) throw new Forbidden("Formulir terlalu besar.");
  const [exists] = await tx.select({ id: records.id }).from(records).where(and(eq(records.collection, key), eq(records.id, id))).limit(1);
  if (exists) throw new Forbidden("Formulir ini sudah terkirim.");
  const [{ minPos }] = await tx.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, key));
  const data: Json = await deriveLinks(tx, key, { ...item, ...(rule.publicDefaults ?? {}) });
  // Visitors never set server-owned fields (e.g. a registration's acceptance).
  for (const f of rule.serverFields ?? []) delete data[f];
  // A registration for a free program needs no payment; any other is unpaid until the gateway confirms it.
  if (key === "registrations" && (await registrationFeeAmount(tx, data)) === 0) data.paymentStatus = "Lunas";
  await tx.insert(records).values({ collection: key, id, data, branchKey: null, nis: null, position: Number(minPos) - 1 });
}

async function applySync(tx: Tx, key: string, rule: CollectionRule, user: User, body: z.infer<typeof syncBody>) {
  const family = isFamily(user);
  const idKey = idKeyOf(rule);
  const deny = (msg = "Anda tidak memiliki akses untuk mengubah data ini.") => {
    throw new Forbidden(msg);
  };

  const fam = family ? familyRule(rule, user) : undefined;
  if (family) {
    if (!fam?.write) deny();
    if (body.delete.length) deny("Wali/santri tidak dapat menghapus data.");
  } else if (!hasAnyPermission(user.role, rule.write)) deny();
  if (rule.appendOnly && body.delete.length) deny("Data ini tidak dapat dihapus.");

  const lookup = dbStudentLookup(tx);
  const ids = [...new Set([...body.upsert.map((r) => String(r[idKey] ?? "")), ...body.delete])].filter(Boolean);
  const existing = new Map(
    ids.length
      ? (await tx.select().from(records).where(and(eq(records.collection, key), inArray(records.id, ids))).for("update")).map((r) => [r.id, r])
      : [],
  );

  // Rows a non-global staff member may touch: their branch, or shared rows.
  const inStaffScope = (branchKey: string | null) => isGlobal(user) || branchKey === null || branchKey === (user.branchId ?? null);
  const familyNis = user.studentId ?? null;

  for (const id of body.delete) {
    const row = existing.get(id);
    if (row && !inStaffScope(row.branchKey)) deny("Data ini milik cabang lain.");
  }
  if (body.delete.length) await tx.delete(records).where(and(eq(records.collection, key), inArray(records.id, body.delete)));

  const [{ minPos }] = await tx
    .select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` })
    .from(records)
    .where(eq(records.collection, key));
  let nextNewPos = Number(minPos) - 1;

  for (const item of body.upsert) {
    const id = String(item[idKey] ?? "").trim();
    if (!id || id.length > 200) throw new Forbidden(`Setiap data harus memiliki "${idKey}".`);
    const prev = existing.get(id);
    let data: Json = item;

    if (rule.appendOnly && prev) deny("Data ini tidak dapat diubah.");

    if (family) {
      const mode = fam!.write!;
      if (prev) {
        if (mode === "create") deny();
        const prevScope = fam!.read === "thread" ? await lookup.threadNis(String((prev.data as Json).threadId ?? "")) : prev.nis;
        if (!familyNis || prevScope !== familyNis) deny();
        // An update may change only the listed fields, and only to the listed values; the rest stays as stored.
        const stored = prev.data as Json;
        const changes: Json = {};
        for (const f of fam!.fields ?? []) {
          if (!(f in item) || JSON.stringify(item[f]) === JSON.stringify(stored[f])) continue;
          const allowed = fam!.values?.[f];
          if (allowed && !allowed.some((v) => JSON.stringify(v) === JSON.stringify(item[f]))) deny();
          changes[f] = item[f];
        }
        data = { ...stored, ...changes };
      } else {
        if (mode === "update") deny();
        // A new row keeps only the fields a family may set; the server fills in status, sender and so on.
        if (fam!.create) {
          data = { ...Object.fromEntries(fam!.create.fields.filter((f) => f in item).map((f) => [f, item[f]])), ...(fam!.create.defaults ?? {}) };
          if (key === "chat_messages") data.author = user.name;
          if (key === "chat_threads" || key === "visit_bookings") data.guardian = user.name;
        }
      }
    }

    if (rule.serverFields) {
      data = { ...data };
      if (prev) {
        const stored = prev.data as Json;
        for (const f of rule.serverFields) {
          if (f in stored) data[f] = stored[f];
          else delete data[f];
        }
      } else {
        // A new row starts empty: a balance or ledger is only ever built up by the server.
        for (const f of rule.serverFields) {
          if (typeof data[f] === "number") data[f] = 0;
          else if (Array.isArray(data[f])) data[f] = [];
          else delete data[f];
        }
      }
    }

    // The audit trail records who acted as the server knows them, not as the page says.
    if (key === "audit_log") {
      data = { ...data, actor: user.name, role: roleDisplayNames[user.role].id, at: new Date().toISOString() };
    }

    data = await deriveLinks(tx, key, data);
    const scope = await deriveScope(key, data, lookup);
    if (family) {
      // Wali/santri may only write about their own santri.
      if (!familyNis) deny();
      if (scope.nis && scope.nis !== familyNis) deny();
      // A chat message must belong to a thread of this family (deriveScope found none otherwise).
      if (key === "chat_messages" && scope.nis !== familyNis) deny();
      scope.nis = familyNis;
      // The branch is the santri's, never one the family sends.
      scope.branchKey = (await lookup.byNis(familyNis!))?.branch ?? null;
      // New rows carry it too: staff pages filter on the row's own branch field.
      if (scope.branchKey && (!prev || "branch" in data)) data = { ...data, branch: scope.branchKey };
    } else {
      if (prev && !inStaffScope(prev.branchKey)) deny("Data ini milik cabang lain.");
      if (!inStaffScope(scope.branchKey)) deny("Anda hanya dapat menyimpan data untuk cabang Anda.");
      if (rule.branchRequired && !scope.branchKey) {
        if (!isGlobal(user) && user.branchId) {
          scope.branchKey = user.branchId;
          data = { ...data, branch: user.branchId };
        } else deny("Pilih cabang untuk data ini.");
      }
    }

    // Keep the visible branch in step with the stored one (a santri row decides it, see deriveScope).
    if (scope.branchKey && typeof data.branch === "string" && data.branch !== "all" && data.branch !== scope.branchKey) data = { ...data, branch: scope.branchKey };

    if (prev) {
      await tx
        .update(records)
        .set({ data, branchKey: scope.branchKey, nis: scope.nis, updatedAt: sql`now()`, updatedBy: user.id })
        .where(and(eq(records.collection, key), eq(records.id, id)));
    } else {
      await tx.insert(records).values({ collection: key, id, data, branchKey: scope.branchKey, nis: scope.nis, position: nextNewPos--, updatedBy: user.id });
    }
    await cascadeRename(tx, key, id, prev?.data as Json | undefined, data, scope.nis);
  }

  // Ordering is a staff concern (the full list is only visible to them). Only rows in the user's scope move.
  if (body.order?.length && !family) {
    const branchCond = isGlobal(user) ? sql`true` : sql`(r.branch_key is null or r.branch_key = ${user.branchId ?? ""})`;
    await tx.execute(sql`
      update records r set position = o.ord
      from unnest(${sql.param(body.order)}::text[]) with ordinality as o(id, ord)
      where r.collection = ${key} and r.id = o.id and ${branchCond}`);
  }
}
