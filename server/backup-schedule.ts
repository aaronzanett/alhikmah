import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "./db/client";
import { records } from "./db/schema";
import { buildBackup } from "./backup";

/**
 * Automatic backups. The server checks once a minute; when the daily backup is switched on (Admin › Backup), the
 * set time (WIB) has passed and today's automatic backup has not run yet, it writes the same file as a manual
 * backup to BACKUP_DIR (gzip, AES-256-GCM when encryption is on), logs it in the backup history, and removes stored
 * backups older than the retention period. Super admins can download stored backups from the history.
 *
 * Copy BACKUP_DIR off the server (rclone, a synced folder …) for an off-site copy; see docs/BACKUP.md.
 */

export interface ScheduleConfig {
  enabled: boolean;
  time: string;
  retentionDays: number;
  encrypt: boolean;
}

export const DEFAULT_SCHEDULE: ScheduleConfig = { enabled: true, time: "02:00", retentionDays: 30, encrypt: true };
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const MAGIC = Buffer.from("AHBK1");
const LOCK_KEY = 4_204_201;
export const STORED_NAME = /^backup-al-hikmah-[0-9-]+\.json\.gz(\.enc)?$/;

export interface BackupStorage {
  dir: string;
  /** Any string; hashed into the AES-256 key. Without it, encrypted backups cannot be written. */
  encryptionKey: string;
}

/** "2026-12-07" and "14:05" in Western Indonesian Time. */
export function wibParts(now: Date) {
  const iso = new Date(now.getTime() + WIB_OFFSET_MS).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

const keyOf = (secret: string) => createHash("sha256").update(secret).digest();

export function encrypt(data: Buffer, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyOf(secret), iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]);
}

export function decrypt(data: Buffer, secret: string) {
  if (!data.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("not an encrypted backup");
  const iv = data.subarray(5, 17);
  const tag = data.subarray(17, 33);
  const decipher = createDecipheriv("aes-256-gcm", keyOf(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data.subarray(33)), decipher.final()]);
}

export async function readConfig(db: Db): Promise<ScheduleConfig> {
  const [row] = await db
    .select({ data: records.data })
    .from(records)
    .where(and(eq(records.collection, "backup_config"), eq(records.id, "_doc")))
    .limit(1);
  const d = (row?.data ?? {}) as Partial<ScheduleConfig>;
  return {
    enabled: typeof d.enabled === "boolean" ? d.enabled : DEFAULT_SCHEDULE.enabled,
    time: typeof d.time === "string" && /^\d{2}:\d{2}$/.test(d.time) ? d.time : DEFAULT_SCHEDULE.time,
    retentionDays: Math.max(7, Number(d.retentionDays) || DEFAULT_SCHEDULE.retentionDays),
    encrypt: typeof d.encrypt === "boolean" ? d.encrypt : DEFAULT_SCHEDULE.encrypt,
  };
}

async function logRun(db: Db, run: { kind: "Otomatis" | "Manual"; location: string; sizeKb: number; status: "Berhasil" | "Gagal"; note: string }, by: string | null) {
  const id = `BK-${run.kind === "Otomatis" ? "A" : "S"}${Date.now()}`;
  const [{ minPos }] = await db.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(inArray(records.collection, ["backup_runs"]));
  await db.insert(records).values({ collection: "backup_runs", id, data: { id, at: new Date().toISOString(), ...run }, position: Number(minPos) - 1, updatedBy: by });
}

async function auditSystem(db: Db, summary: string, recordId: string) {
  const id = `AUD-${randomUUID().slice(0, 12).toUpperCase()}`;
  const entry = { id, at: new Date().toISOString(), actor: "Sistem (terjadwal)", role: "Sistem", branch: "Semua", module: "Backup", action: "export", recordId, summary };
  const [{ minPos }] = await db.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(inArray(records.collection, ["audit_log"]));
  await db.insert(records).values({ collection: "audit_log", id, data: entry, position: Number(minPos) - 1 });
}

/** Whether today's automatic backup has already been attempted (success or failure). */
async function ranToday(db: Db, today: string) {
  const rows = await db
    .select({ at: sql<string>`${records.data}->>'at'` })
    .from(records)
    .where(and(eq(records.collection, "backup_runs"), sql`${records.data}->>'kind' = 'Otomatis'`))
    .orderBy(sql`${records.data}->>'at' desc`)
    .limit(1);
  return rows.some((r) => wibParts(new Date(r.at)).date === today);
}

/** Removes stored backups older than the retention period. Returns how many were removed. */
export async function pruneStored(storage: BackupStorage, retentionDays: number, now = new Date()) {
  if (!storage.dir) return 0;
  const names = await readdir(storage.dir).catch(() => [] as string[]);
  let removed = 0;
  for (const name of names.filter((n) => STORED_NAME.test(n))) {
    const s = await stat(join(storage.dir, name));
    if (now.getTime() - s.mtime.getTime() > retentionDays * 86_400_000) {
      await unlink(join(storage.dir, name));
      removed++;
    }
  }
  return removed;
}

/**
 * Writes one backup to the server folder and logs it. Used by the schedule ("Otomatis") and by the
 * "Simpan di server" button ("Manual"). Never throws: a failure is logged as a failed run.
 */
export async function runStoredBackup(db: Db, storage: BackupStorage, opts: { kind: "Otomatis" | "Manual"; by?: { id: string; name: string } }) {
  const config = await readConfig(db);
  const kind = opts.kind;
  try {
    if (!storage.dir) {
      throw new Error("Server ini tidak memiliki penyimpanan file backup (mis. Vercel). Gunakan 'Unduh backup' dan simpan filenya di tempat aman.");
    }
    if (config.encrypt && !storage.encryptionKey) {
      throw new Error("Enkripsi aktif tetapi BACKUP_ENCRYPTION_KEY belum diatur di server.");
    }
    const file = await buildBackup(db, { name: opts.by?.name ?? "Sistem (terjadwal)" });
    let body = gzipSync(Buffer.from(JSON.stringify(file)));
    let name = `backup-al-hikmah-${file.createdAt.slice(0, 19).replace(/[:T]/g, "-")}.json.gz`;
    if (config.encrypt) {
      body = encrypt(body, storage.encryptionKey);
      name += ".enc";
    }
    await mkdir(storage.dir, { recursive: true });
    await writeFile(join(storage.dir, name), body);
    const pruned = await pruneStored(storage, config.retentionDays);
    const modules = Object.keys(file.manifest.records).length;
    const note = `${file.manifest.totalRecords} data · ${modules} modul · ${file.manifest.files ?? 0} file${config.encrypt ? " · terenkripsi" : ""}${pruned ? ` · ${pruned} backup lama dihapus (retensi ${config.retentionDays} hari)` : ""}`;
    await logRun(db, { kind, location: name, sizeKb: Math.max(1, Math.round(body.length / 1024)), status: "Berhasil", note }, opts.by?.id ?? null);
    if (kind === "Otomatis") await auditSystem(db, `Backup otomatis disimpan di server (${file.manifest.totalRecords} data)`, name);
    return { ok: true as const, name, note };
  } catch (e) {
    const note = e instanceof Error ? e.message : String(e);
    await logRun(db, { kind, location: "-", sizeKb: 0, status: "Gagal", note }, opts.by?.id ?? null).catch(() => undefined);
    return { ok: false as const, note };
  }
}

/** One scheduler tick: runs today's automatic backup when it is due. Safe with several API processes (advisory lock). */
export async function tick(db: Db, storage: BackupStorage, now = new Date()) {
  const config = await readConfig(db);
  if (!config.enabled) return null;
  const { date, time } = wibParts(now);
  if (time < config.time) return null;
  // A session lock lives on one connection, so take and release it on the same pooled client.
  const client = await (db.$client as { connect: () => Promise<{ query: (q: string, v: unknown[]) => Promise<{ rows: { ok?: boolean }[] }>; release: () => void }> }).connect();
  try {
    const locked = await client.query("select pg_try_advisory_lock($1) as ok", [LOCK_KEY]);
    if (!locked.rows[0]?.ok) return null;
    try {
      if (await ranToday(db, date)) return null;
      return await runStoredBackup(db, storage, { kind: "Otomatis" });
    } finally {
      await client.query("select pg_advisory_unlock($1)", [LOCK_KEY]);
    }
  } finally {
    client.release();
  }
}

export function startBackupSchedule(db: Db, storage: BackupStorage) {
  const run = () =>
    tick(db, storage)
      .then((r) => r && console.warn(`Automatic backup: ${r.ok ? `saved ${r.name}` : `FAILED — ${r.note}`}`))
      .catch((e) => console.error("backup schedule failed", e));
  setTimeout(run, 10_000).unref();
  setInterval(run, 60_000).unref();
}

/** Reads a stored backup back as the plain JSON backup file (for download and restore). */
export async function readStored(storage: BackupStorage, name: string) {
  if (!storage.dir || !STORED_NAME.test(name)) return null;
  const raw = await readFile(resolve(storage.dir, name)).catch(() => null);
  if (!raw) return null;
  const gz = name.endsWith(".enc") ? decrypt(raw, storage.encryptionKey) : raw;
  return gunzipSync(gz);
}
