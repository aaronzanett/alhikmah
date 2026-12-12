import { createHash, randomUUID } from "node:crypto";
import { asc, inArray, notInArray, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { getCollectionRule } from "../src/lib/collections";
import { roleDisplayNames, type User } from "../src/types/auth";
import { requireAuth, requirePermission, type AuthEnv } from "./auth";
import type { Db } from "./db/client";
import { readStored, runStoredBackup, type BackupStorage } from "./backup-schedule";
import { branches, files, paymentEvents, paymentIntents, records, users } from "./db/schema";

/**
 * /api/backup (super admin, `backup.manage`)
 *   GET  /export    every module record, branch and payment straight from PostgreSQL, with a manifest and checksum
 *   POST /restore   `{ backup, dryRun? }`: validates the file, then (unless dryRun) replaces the data in one transaction
 *
 * What a backup holds: the `records` table (all modules), branches, payment_intents, payment_events and the uploaded
 * files (images and report-card templates, base64; since version 3).
 * Accounts and passwords are left out on purpose: a leaked backup file must not leak credentials, and restoring
 * old accounts could lock the current administrators out. Use the daily `pg_dump` (docs/BACKUP.md) for disaster recovery.
 *
 * Restore keeps history that must never be rewritten: the audit log and the backup history are merged, not replaced.
 */

export const BACKUP_VERSION = 3;
/** Version 2 files (before uploads were stored as files) are still accepted. */
const READABLE_VERSIONS = [2, 3];
/** Collections a restore merges into instead of replacing. */
const KEEP_HISTORY = ["audit_log", "backup_runs"];
const CHUNK = 500;

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const iso = z.string().min(1).max(40);
const recordRow = z.object({
  collection: z.string().min(1).max(100),
  id: z.string().min(1).max(200),
  data: z.unknown(),
  branchKey: z.string().max(200).nullable(),
  nis: z.string().max(200).nullable(),
  position: z.number().int(),
  createdAt: iso,
  updatedAt: iso,
  updatedBy: z.string().uuid().nullable(),
});
const branchRow = z.object({
  id: z.string().min(1).max(50),
  key: z.string().min(1).max(100),
  name: z.string().max(200),
  location: z.string().max(500),
  status: z.enum(["Aktif", "Nonaktif"]),
});
const intentRow = z.record(z.string(), z.unknown()).and(z.object({ id: z.string().uuid(), orderId: z.string().min(1) }));
const eventRow = z.record(z.string(), z.unknown()).and(z.object({ id: z.string().uuid() }));
const storedFile = z.object({
  id: z.string().uuid(),
  mime: z.string().min(1).max(200),
  size: z.number().int().nonnegative(),
  base64: z.string(),
  createdAt: iso,
});

const dataSchema = z.object({
  branches: z.array(branchRow),
  records: z.array(recordRow),
  paymentIntents: z.array(intentRow),
  paymentEvents: z.array(eventRow),
  files: z.array(storedFile).optional(),
});
const fileSchema = z.object({
  app: z.literal("al-hikmah"),
  version: z.union([z.literal(2), z.literal(3)]),
  createdAt: iso,
  createdBy: z.string().max(200).optional(),
  manifest: z.object({
    records: z.record(z.string(), z.number().int().nonnegative()),
    totalRecords: z.number().int().nonnegative(),
    branches: z.number().int().nonnegative(),
    paymentIntents: z.number().int().nonnegative(),
    paymentEvents: z.number().int().nonnegative(),
    files: z.number().int().nonnegative().optional(),
  }),
  checksum: z.string().regex(/^[a-f0-9]{64}$/),
  data: dataSchema,
});
export type BackupFile = z.infer<typeof fileSchema>;
type BackupData = z.infer<typeof dataSchema>;

const restoreBody = z.object({ backup: z.unknown(), dryRun: z.boolean().optional() });

export const checksumOf = (data: BackupData) => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const isoOf = (d: Date | string | null | undefined) => (d instanceof Date ? d.toISOString() : d ?? null);

function countByCollection(rows: { collection: string }[]) {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.collection] = (out[r.collection] ?? 0) + 1;
  return out;
}

export async function buildBackup(db: Db | Tx, user: Pick<User, "name">): Promise<BackupFile> {
  const recordRows = await db.select().from(records).orderBy(asc(records.collection), asc(records.position), asc(records.createdAt));
  const branchRows = await db.select().from(branches).orderBy(asc(branches.id));
  const intentRows = await db.select().from(paymentIntents).orderBy(asc(paymentIntents.createdAt));
  const eventRows = await db.select().from(paymentEvents).orderBy(asc(paymentEvents.receivedAt));
  const fileRows = await db.select().from(files).orderBy(asc(files.createdAt));

  const data: BackupData = {
    branches: branchRows.map((b) => ({ id: b.id, key: b.key, name: b.name, location: b.location, status: b.status as "Aktif" | "Nonaktif" })),
    records: recordRows.map((r) => ({
      collection: r.collection,
      id: r.id,
      data: r.data,
      branchKey: r.branchKey,
      nis: r.nis,
      position: r.position,
      createdAt: isoOf(r.createdAt)!,
      updatedAt: isoOf(r.updatedAt)!,
      updatedBy: r.updatedBy,
    })),
    paymentIntents: intentRows.map((i) => ({
      ...i,
      expiresAt: isoOf(i.expiresAt),
      paidAt: isoOf(i.paidAt),
      createdAt: isoOf(i.createdAt),
      updatedAt: isoOf(i.updatedAt),
    })),
    paymentEvents: eventRows.map((e) => ({ ...e, receivedAt: isoOf(e.receivedAt) })),
    files: fileRows.map((f) => ({ id: f.id, mime: f.mime, size: f.size, base64: Buffer.from(f.bytes).toString("base64"), createdAt: isoOf(f.createdAt)! })),
  };
  return {
    app: "al-hikmah",
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    createdBy: user.name,
    manifest: {
      records: countByCollection(data.records),
      totalRecords: data.records.length,
      branches: data.branches.length,
      paymentIntents: data.paymentIntents.length,
      paymentEvents: data.paymentEvents.length,
      files: data.files!.length,
    },
    checksum: checksumOf(data),
    data,
  };
}

export class BackupError extends Error {}

/** Checks the file's shape, checksum and manifest; throws a user-facing BackupError when anything is off. */
export function validateBackup(input: unknown): BackupFile {
  const raw = input as { app?: unknown; version?: unknown } | null;
  if (!raw || raw.app !== "al-hikmah") throw new BackupError("File ini bukan backup Al-Hikmah.");
  if (!READABLE_VERSIONS.includes(raw.version as number)) {
    throw new BackupError(
      raw.version === 1
        ? "Backup versi lama (dibuat dari browser) tidak lengkap dan tidak dapat dipulihkan. Buat backup baru."
        : "Versi backup tidak didukung.",
    );
  }
  const parsed = fileSchema.safeParse(input);
  if (!parsed.success) throw new BackupError("Struktur file backup rusak atau tidak lengkap.");
  const file = parsed.data;
  if (checksumOf(file.data) !== file.checksum) throw new BackupError("Checksum tidak cocok: file backup telah berubah atau rusak.");

  const m = file.manifest;
  const counts = countByCollection(file.data.records);
  const sameCounts =
    m.totalRecords === file.data.records.length &&
    m.branches === file.data.branches.length &&
    m.paymentIntents === file.data.paymentIntents.length &&
    m.paymentEvents === file.data.paymentEvents.length &&
    (m.files ?? 0) === (file.data.files?.length ?? 0) &&
    Object.keys({ ...counts, ...m.records }).every((k) => counts[k] === m.records[k]);
  if (!sameCounts) throw new BackupError("Jumlah data tidak sesuai dengan manifest backup.");

  const unknown = [...new Set(file.data.records.map((r) => r.collection))].filter((k) => !getCollectionRule(k));
  if (unknown.length) throw new BackupError(`Backup berisi modul yang tidak dikenal: ${unknown.slice(0, 5).join(", ")}.`);
  const ids = new Set<string>();
  for (const r of file.data.records) {
    const k = `${r.collection}\u0000${r.id}`;
    if (ids.has(k)) throw new BackupError(`Data ganda di modul ${r.collection}: ${r.id}.`);
    ids.add(k);
  }
  for (const f of file.data.files ?? []) {
    if (Buffer.from(f.base64, "base64").length !== f.size) throw new BackupError(`File ${f.id} di dalam backup rusak.`);
  }
  return file;
}

export interface RestoreSummary {
  createdAt: string;
  createdBy?: string;
  /** `kept`: history that a restore merges into rather than replaces (audit log, backup history). */
  modules: { collection: string; current: number; backup: number; kept: boolean }[];
  totalCurrent: number;
  totalBackup: number;
  branches: number;
  paymentIntents: number;
  files: number;
}

async function summarize(db: Db | Tx, file: BackupFile): Promise<RestoreSummary> {
  const current = await db
    .select({ collection: records.collection, n: sql<number>`count(*)::int` })
    .from(records)
    .groupBy(records.collection);
  const now = Object.fromEntries(current.map((r) => [r.collection, Number(r.n)]));
  const keys = [...new Set([...Object.keys(now), ...Object.keys(file.manifest.records)])].sort();
  return {
    createdAt: file.createdAt,
    createdBy: file.createdBy,
    modules: keys.map((k) => ({ collection: k, current: now[k] ?? 0, backup: file.manifest.records[k] ?? 0, kept: KEEP_HISTORY.includes(k) })),
    totalCurrent: Object.values(now).reduce((a, b) => a + b, 0),
    totalBackup: file.manifest.totalRecords,
    branches: file.manifest.branches,
    paymentIntents: file.manifest.paymentIntents,
    files: file.manifest.files ?? 0,
  };
}

const toDate = (v: unknown) => (typeof v === "string" ? new Date(v) : v instanceof Date ? v : null);

export async function restoreBackup(tx: Tx, file: BackupFile) {
  const { data } = file;
  const userIds = new Set((await tx.select({ id: users.id }).from(users)).map((u) => u.id));
  const knownUser = (id: unknown) => (typeof id === "string" && userIds.has(id) ? id : null);

  // Branches: upsert only. Accounts point at branch keys, so a branch is never deleted by a restore.
  for (const b of data.branches) {
    await tx
      .insert(branches)
      .values(b)
      .onConflictDoUpdate({ target: branches.id, set: { key: b.key, name: b.name, location: b.location, status: b.status, updatedAt: sql`now()` } });
  }

  // Module data: replace everything except the history that must stay append-only.
  await tx.delete(records).where(notInArray(records.collection, KEEP_HISTORY));
  const rows = data.records.map((r) => ({
    collection: r.collection,
    id: r.id,
    data: r.data as object,
    branchKey: r.branchKey,
    nis: r.nis,
    position: r.position,
    createdAt: new Date(r.createdAt),
    updatedAt: new Date(r.updatedAt),
    updatedBy: knownUser(r.updatedBy),
  }));
  for (let i = 0; i < rows.length; i += CHUNK) {
    await tx.insert(records).values(rows.slice(i, i + CHUNK)).onConflictDoNothing({ target: [records.collection, records.id] });
  }

  // Uploaded files: added when missing. A file's id always holds the same bytes, so existing ones stay as they are,
  // and files are never deleted by a restore (a link in the restored data may still point at them).
  const fileRows = (data.files ?? []).map((f) => ({
    id: f.id,
    mime: f.mime,
    size: f.size,
    bytes: Buffer.from(f.base64, "base64"),
    createdAt: new Date(f.createdAt),
  }));
  for (let i = 0; i < fileRows.length; i += 50) await tx.insert(files).values(fileRows.slice(i, i + 50)).onConflictDoNothing({ target: files.id });

  // Payments: replace (events cascade with their intents).
  await tx.delete(paymentEvents);
  await tx.delete(paymentIntents);
  const intents = data.paymentIntents.map((i) => ({
    ...(i as typeof paymentIntents.$inferInsert),
    expiresAt: toDate(i.expiresAt)!,
    paidAt: toDate(i.paidAt),
    createdAt: toDate(i.createdAt) ?? undefined,
    updatedAt: toDate(i.updatedAt) ?? undefined,
    createdBy: knownUser(i.createdBy),
  }));
  for (let i = 0; i < intents.length; i += CHUNK) await tx.insert(paymentIntents).values(intents.slice(i, i + CHUNK));
  const intentIds = new Set(intents.map((i) => i.id));
  const events = data.paymentEvents.map((e) => ({
    ...(e as typeof paymentEvents.$inferInsert),
    intentId: typeof e.intentId === "string" && intentIds.has(e.intentId) ? e.intentId : null,
    receivedAt: toDate(e.receivedAt) ?? undefined,
  }));
  for (let i = 0; i < events.length; i += CHUNK) await tx.insert(paymentEvents).values(events.slice(i, i + CHUNK));
}

/** Writes an audit-log row the same shape the app's `appendAudit` uses. */
async function audit(db: Db | Tx, user: User, action: "export" | "restore", recordId: string, summary: string) {
  const id = `AUD-${randomUUID().slice(0, 12).toUpperCase()}`;
  const entry = {
    id,
    at: new Date().toISOString(),
    actor: user.name,
    role: roleDisplayNames[user.role].id,
    branch: user.branchId ?? "Semua",
    module: "Backup",
    action,
    recordId,
    summary,
  };
  const [{ minPos }] = await db.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(inArray(records.collection, ["audit_log"]));
  await db.insert(records).values({ collection: "audit_log", id, data: entry, branchKey: user.branchId ?? null, position: Number(minPos) - 1, updatedBy: user.id });
}

async function logRun(db: Db | Tx, user: User, run: { location: string; sizeKb: number; status: "Berhasil" | "Gagal"; note: string }) {
  const id = `BK-M${Date.now()}`;
  const [{ minPos }] = await db.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(inArray(records.collection, ["backup_runs"]));
  const data = { id, at: new Date().toISOString(), kind: "Manual", ...run };
  await db.insert(records).values({ collection: "backup_runs", id, data, position: Number(minPos) - 1, updatedBy: user.id });
}

export const backupFileName = (createdAt: string) => `backup-al-hikmah-${createdAt.slice(0, 19).replace(/[:T]/g, "-")}.json`;

export function backupRoutes(storage: BackupStorage) {
  const app = new Hono<AuthEnv>();
  app.use(requireAuth, requirePermission("backup.manage"));

  /** "Simpan di server sekarang": the same as the automatic backup, on demand. */
  app.post("/run", async (c) => {
    const r = await runStoredBackup(c.var.db, storage, { kind: "Manual", by: { id: c.var.user.id, name: c.var.user.name } });
    if (r.ok) await audit(c.var.db, c.var.user, "export", r.name, `Backup disimpan di server (${r.note})`);
    return c.json(r, r.ok ? 201 : 500);
  });

  /** Downloads a backup stored on the server as a plain JSON backup file (decrypted), ready for "Pulihkan". */
  app.get("/stored/:name", async (c) => {
    const name = c.req.param("name");
    let body: Buffer | null;
    try {
      body = await readStored(storage, name);
    } catch {
      return c.json({ error: "File backup tidak dapat dibuka (kunci enkripsi berbeda atau file rusak)." }, 422);
    }
    if (!body) return c.json({ error: "File backup tidak ditemukan di server (mungkin sudah dihapus karena retensi)." }, 404);
    const jsonName = name.replace(/.json.gz(.enc)?$/, ".json");
    return c.body(new Uint8Array(body), 200, { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${jsonName}"`, "Cache-Control": "no-store" });
  });

  app.get("/export", async (c) => {
    const db = c.var.db;
    const user = c.var.user;
    const file = await buildBackup(db, user);
    const body = JSON.stringify(file);
    const name = backupFileName(file.createdAt);
    const modules = Object.keys(file.manifest.records).length;
    await logRun(db, user, {
      location: name,
      sizeKb: Math.max(1, Math.round(Buffer.byteLength(body) / 1024)),
      status: "Berhasil",
      note: `${file.manifest.totalRecords} data · ${modules} modul · ${file.manifest.paymentIntents} transaksi pembayaran`,
    });
    await audit(db, user, "export", name, `Backup manual diunduh (${file.manifest.totalRecords} data dari ${modules} modul)`);
    return c.body(body, 200, { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" });
  });

  app.post("/restore", async (c) => {
    const parsed = restoreBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Data tidak valid." }, 400);
    let file: BackupFile;
    try {
      file = validateBackup(parsed.data.backup);
    } catch (e) {
      if (e instanceof BackupError) return c.json({ error: e.message }, 422);
      throw e;
    }
    const db = c.var.db;
    const user = c.var.user;
    if (parsed.data.dryRun) return c.json({ summary: await summarize(db, file) });

    const summary = await db.transaction(async (tx) => {
      await restoreBackup(tx, file);
      const after = await summarize(tx, file);
      // Every restored module must now hold exactly what the backup holds (history modules may hold more).
      const mismatch = after.modules.find((m) => !m.kept && m.current !== m.backup);
      if (mismatch) throw new BackupError(`Verifikasi gagal pada modul ${mismatch.collection}. Tidak ada data yang diubah.`);
      await audit(tx, user, "restore", backupFileName(file.createdAt), `Data dipulihkan dari backup ${file.createdAt} (${file.manifest.totalRecords} data)`);
      return after;
    }).catch((e: unknown) => {
      if (e instanceof BackupError) return e;
      throw e;
    });
    if (summary instanceof BackupError) return c.json({ error: summary.message }, 422);
    return c.json({ ok: true, summary });
  });

  return app;
}
