import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { DEFAULT_TEMPLATES, renderTemplate, TRIGGER_KEYS, TRIGGER_PERMISSION, type Channel, type NotificationTemplate, type TriggerKey } from "../src/lib/notificationTemplates";
import { GLOBAL_ROLES, hasPermission, type Permission, type User } from "../src/types/auth";
import { requireAuth, type AuthEnv } from "./auth";
import type { Db } from "./db/client";
import { records } from "./db/schema";

/*
 * Automatic notices to guardians (Komunikasi › Notifikasi › Notifikasi Otomatis). Staff pages report what happened
 * (a leave decision, a clinic visit, a violation…); the server renders the template, puts the notice in the
 * guardian's portal inbox, and queues a delivery-log line per external channel. No WhatsApp/e-mail provider is
 * connected yet, so those lines stay "Antre" until one is (see docs, roadmap).
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Conn = Db | Tx;
type Json = Record<string, unknown>;

export interface GuardianNotice {
  trigger: TriggerKey;
  nis: string;
  /** Template values; {santri} and {wali} are filled in by the server. */
  vars?: Record<string, string | number>;
  /** Portal page the notice opens, e.g. /portal/leave. */
  link?: string;
  /** Makes the notice idempotent: the same trigger + ref is stored once (e.g. one "late" notice per leave). */
  ref?: string;
}

async function template(db: Conn, key: TriggerKey): Promise<NotificationTemplate> {
  const [row] = await db.select({ data: records.data }).from(records).where(and(eq(records.collection, "notif_templates"), eq(records.id, key))).limit(1);
  const base = DEFAULT_TEMPLATES.find((t) => t.key === key)!;
  return row ? { ...base, ...(row.data as Partial<NotificationTemplate>) } : base;
}

async function student(db: Conn, nis: string) {
  const [row] = await db.select({ data: records.data, branch: records.branchKey }).from(records).where(and(eq(records.collection, "students"), eq(records.nis, nis))).limit(1);
  return row ? { name: String((row.data as Json).name ?? nis), branch: row.branch, data: row.data as Json } : null;
}

async function guardianName(db: Conn, nis: string, fallback: Json): Promise<string> {
  const [row] = await db
    .select({ name: sql<string>`${records.data}->>'name'` })
    .from(records)
    .where(and(eq(records.collection, "guardians"), sql`${records.data}->'childrenNis' ? ${nis}`))
    .limit(1);
  return row?.name || String(fallback.guardianName ?? "Bapak/Ibu");
}

async function nextPosition(db: Conn, collection: string) {
  const [{ minPos }] = await db.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, collection));
  return Number(minPos) - 1;
}

const clean = (v: string | number) => String(v).replace(/\s+/g, " ").trim().slice(0, 300);

/**
 * Stores one notice: inbox entry for the guardian plus queued delivery lines. Returns false when the template is
 * switched off, the santri is unknown, or this ref was already notified.
 */
export async function notifyGuardian(db: Conn, n: GuardianNotice, by: string | null = null): Promise<boolean> {
  const tpl = await template(db, n.trigger);
  if (!tpl.enabled) return false;
  const s = await student(db, n.nis);
  if (!s) return false;
  const wali = await guardianName(db, n.nis, s.data);
  const values = { ...Object.fromEntries(Object.entries(n.vars ?? {}).map(([k, v]) => [k, clean(v)])), santri: s.name, wali };
  const body = renderTemplate(tpl.body, values);
  const at = new Date().toISOString();
  const id = n.ref ? `IN-${n.trigger}-${n.ref}`.slice(0, 200) : `IN-${randomUUID().slice(0, 12).toUpperCase()}`;
  const inbox = { id, nis: n.nis, at, title: tpl.name, body, category: tpl.category, read: false, ...(n.link ? { link: n.link } : {}) };
  const inserted = await db
    .insert(records)
    .values({ collection: "guardian_inbox", id, data: inbox, branchKey: s.branch, nis: n.nis, position: await nextPosition(db, "guardian_inbox"), updatedBy: by })
    .onConflictDoNothing()
    .returning({ id: records.id });
  if (!inserted.length) return false;
  const channels = (Object.keys(tpl.channels) as Channel[]).filter((c) => tpl.channels[c]);
  let pos = await nextPosition(db, "delivery_logs");
  for (const channel of channels) {
    const logId = `DL-${randomUUID().slice(0, 12).toUpperCase()}`;
    // Push = the portal inbox, delivered now. WhatsApp/e-mail wait for a sending provider.
    const log = { id: logId, at, recipient: wali, student: s.name, branch: s.branch ?? "all", channel, subject: tpl.name, status: channel === "push" ? "Terkirim" : "Antre" };
    await db.insert(records).values({ collection: "delivery_logs", id: logId, data: log, branchKey: s.branch, nis: n.nis, position: pos--, updatedBy: by });
  }
  return true;
}

const notice = z.object({
  trigger: z.enum(TRIGGER_KEYS as [TriggerKey, ...TriggerKey[]]),
  nis: z.string().trim().min(1).max(50),
  vars: z.record(z.string().regex(/^[a-z_]{1,30}$/), z.union([z.string().max(300), z.number()])).optional(),
  link: z.string().regex(/^\/portal(\/[a-z-]+)*$/).max(60).optional(),
  ref: z.string().trim().min(1).max(120).optional(),
});
const body = z.object({ items: z.array(notice).min(1).max(1000) });

export function notifyRoutes() {
  const app = new Hono<AuthEnv>();
  app.use(requireAuth);

  /** Staff report events; each needs the permission that manages its record, for a santri of their branch. */
  app.post("/", async (c) => {
    const parsed = body.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Data notifikasi tidak valid." }, 400);
    const user: User = c.var.user;
    if (user.role === "guardian" || user.role === "student") return c.json({ error: "Anda tidak memiliki akses untuk tindakan ini." }, 403);
    for (const n of parsed.data.items) {
      if (!hasPermission(user.role, TRIGGER_PERMISSION[n.trigger] as Permission)) return c.json({ error: "Anda tidak memiliki akses untuk mengirim notifikasi ini." }, 403);
    }
    const sent = await c.var.db.transaction(async (tx) => {
      let count = 0;
      for (const n of parsed.data.items) {
        const s = await student(tx, n.nis);
        if (!s) continue;
        if (!GLOBAL_ROLES.includes(user.role) && s.branch && s.branch !== user.branchId) continue; // another branch's santri
        if (await notifyGuardian(tx, n, user.id)) count++;
      }
      return count;
    });
    return c.json({ sent });
  });

  return app;
}
