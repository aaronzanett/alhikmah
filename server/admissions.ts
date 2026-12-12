import { randomInt, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { fillTemplate, REDACTED, waNumber, withAdmissionDefaults, type AdmissionSettings } from "../src/lib/admissionSettings";
import { GLOBAL_ROLES, roleDisplayNames, type User } from "../src/types/auth";
import { hashPassword, requireAuth, requirePermission, type AuthEnv } from "./auth";
import type { Db } from "./db/client";
import { branches, records, sessions, users } from "./db/schema";
import { applyFixedVaPayment } from "./payments/fixed-va";
import type { PaymentProvider } from "./payments/provider";
import { whatsappSender } from "./whatsapp";

/**
 * /api/admissions: from accepted registrant to enrolled santri, in one step.
 *
 *   POST /:id/accept              (`registrations.manage`) { className, room, branch, programId?, guardian? }
 *       Creates, in one transaction: the santri record with a new NIS, the guardian record (or links an existing one,
 *       for siblings), a santri login (NIS) and a guardian login, both with temporary passwords that must be changed
 *       at first sign-in, the santri's permanent virtual account, and the WhatsApp message to the guardian.
 *       A registrant is accepted once only: the registration is locked and stamped, so a second click, a second
 *       admin or a retry can never create a second santri, account or VA.
 *   POST /outbox/:id/sent         marks a message sent by hand and blanks the passwords stored in it.
 *   POST /outbox/:id/resend       new temporary passwords for both logins and a new message (lost or wrong number).
 *   POST /va/:nis/simulate        (`payments.manage`, sandbox only) a transfer into the santri's VA.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Json = Record<string, unknown>;

class AdmissionError extends Error {
  constructor(message: string, public status: 400 | 403 | 404 | 409 = 400, public extra: Json = {}) {
    super(message);
  }
}

const acceptBody = z.object({
  className: z.string().trim().min(1).max(50),
  room: z.string().trim().max(80).default(""),
  branch: z.string().trim().min(1).max(50),
  programId: z.string().trim().max(100).optional(),
  /** "link" (default): a guardian with the same phone or email is this family's guardian. "new": the committee
   *  decided the match is someone else (a shared family phone), so a separate guardian record is made. */
  guardian: z.enum(["link", "new"]).default("link"),
});

// No 0/O, 1/l/I: these passwords are read off a phone screen and typed by hand.
const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function temporaryPassword(length: number) {
  let out = "";
  for (let i = 0; i < length; i++) out += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  // Always at least one digit, so it passes any "letters and numbers" rule.
  return /\d/.test(out) ? out : out.slice(0, -1) + String(randomInt(2, 10));
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const wibNow = () => new Date(Date.now() + 7 * 3600_000);

/** Intake year of a registration: waves from July onwards admit for the next July (same rule as the public site). */
function intakeYear(registeredAt: string) {
  const d = /^\d{4}-\d{2}/.test(registeredAt) ? registeredAt : wibNow().toISOString().slice(0, 10);
  const y = Number(d.slice(0, 4));
  return Number(d.slice(5, 7)) >= 7 ? y + 1 : y;
}

async function readDoc(tx: Tx | Db, collection: string): Promise<Json | null> {
  const [row] = await tx.select({ data: records.data }).from(records).where(eq(records.collection, collection)).limit(1);
  return (row?.data as Json | undefined) ?? null;
}

async function nextPosition(tx: Tx, collection: string) {
  const [{ minPos }] = await tx.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, collection));
  return Number(minPos) - 1;
}

async function insertRecord(tx: Tx, collection: string, id: string, data: Json, scope: { branchKey: string | null; nis?: string | null }, by: string) {
  await tx.insert(records).values({ collection, id, data, branchKey: scope.branchKey, nis: scope.nis ?? null, position: await nextPosition(tx, collection), updatedBy: by });
}

async function auditEntry(tx: Tx, user: User, action: string, recordId: string, summary: string, after?: Json) {
  const id = `AUD-${randomUUID().slice(0, 12).toUpperCase()}`;
  const data = { id, at: new Date().toISOString(), actor: user.name, role: roleDisplayNames[user.role].id, branch: user.branchId ?? "Semua", module: "Penerimaan Santri", action, recordId, summary, ...(after ? { after } : {}) };
  await insertRecord(tx, "audit_log", id, data, { branchKey: user.branchId ?? null }, user.id);
}

/** Next free NIS for a prefix. Serialised with an advisory lock, so two acceptances at once never share a number. */
async function nextNis(tx: Tx, prefix: string, digits: number) {
  // NIS are numeric (the numbering below only counts digits); a letter prefix would always yield …0001.
  if (!/^\d{0,8}$/.test(prefix)) throw new AdmissionError("Awalan NIS hanya boleh berisi angka (maksimal 8). Ubah di Pengaturan penerimaan.", 400);
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`nis:${prefix}`}))`);
  const len = prefix.length + digits;
  const { rows } = await tx.execute<{ n: number | null }>(sql`
    select max(substr(id, ${prefix.length + 1})::int) as n from (
      select nis as id from records where collection = 'students' and nis like ${`${prefix}%`} and length(nis) = ${len} and nis ~ '^[0-9]+$'
      union all
      select username from users where username like ${`${prefix}%`} and length(username) = ${len} and username ~ '^[0-9]+$'
    ) t`);
  const next = (Number(rows[0]?.n) || 0) + 1;
  if (String(next).length > digits) throw new AdmissionError(`Nomor urut NIS untuk awalan ${prefix} sudah habis. Tambah jumlah digit di Pengaturan penerimaan.`, 409);
  return prefix + String(next).padStart(digits, "0");
}

async function loginTaken(tx: Tx, login: string) {
  const [row] = await tx
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${login.toLowerCase()} or lower(${users.username}) = ${login.toLowerCase()}`)
    .limit(1);
  return !!row;
}

function message(settings: AdmissionSettings, v: Record<string, string>) {
  const body = fillTemplate(settings.waTemplate, v);
  const redacted = fillTemplate(settings.waTemplate, { ...v, sandi_wali: REDACTED, sandi_santri: REDACTED });
  return { body, redacted };
}

export function admissionRoutes(provider: PaymentProvider) {
  const app = new Hono<AuthEnv>();
  app.use(requireAuth);

  const run = async <T,>(fn: () => Promise<T>) => {
    try {
      return { ok: true as const, value: await fn() };
    } catch (e) {
      if (e instanceof AdmissionError) return { ok: false as const, error: e };
      throw e;
    }
  };

  app.post("/:id/accept", requirePermission("registrations.manage"), async (c) => {
    const parsed = acceptBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Pilih cabang dan kelas untuk santri ini." }, 400);
    const input = parsed.data;
    const user = c.var.user;
    const regId = c.req.param("id");
    const origin = c.req.header("origin") ?? "";

    const result = await run(() =>
      c.var.db.transaction(async (tx) => {
        const found = await tx.execute(sql`select data from records where collection = 'registrations' and id = ${regId} limit 1 for update`);
        const reg = (found.rows[0] as { data: Json } | undefined)?.data;
        if (!reg) throw new AdmissionError("Data pendaftar tidak ditemukan.", 404);
        if (reg.acceptance) throw new AdmissionError("Pendaftar ini sudah diterima dan akunnya sudah dibuat.", 409, { acceptance: reg.acceptance as Json });
        if (!GLOBAL_ROLES.includes(user.role) && user.branchId && input.branch !== user.branchId) throw new AdmissionError("Anda hanya dapat menerima santri untuk cabang Anda.", 403);

        const [branchRow] = await tx.select({ key: branches.key }).from(branches).where(eq(branches.key, input.branch)).limit(1);
        if (!branchRow) throw new AdmissionError("Cabang tidak dikenal.", 400);
        const name = String(reg.studentName ?? "").trim();
        const birthDate = String(reg.birthDate ?? "");
        if (!name) throw new AdmissionError("Nama santri pada pendaftaran kosong.", 400);

        // ── duplicates: the same registration, or the same child entered twice ──
        const dup = await tx.execute<{ nis: string; name: string }>(sql`
          select nis, data->>'name' as name from records
          where collection = 'students'
            and (data->>'registrationId' = ${regId}
                 or (lower(data->>'name') = ${name.toLowerCase()} and ${birthDate} <> '' and data->>'birthDate' = ${birthDate}))
          limit 1`);
        if (dup.rows[0]) throw new AdmissionError(`Santri ini sudah terdaftar: ${dup.rows[0].name} (NIS ${dup.rows[0].nis}).`, 409, { nis: dup.rows[0].nis });

        const settings = withAdmissionDefaults(await readDoc(tx, "admission_settings"));
        const year = intakeYear(String(reg.registeredAt ?? ""));
        const prefix = settings.nisPrefix === "custom" && settings.customPrefix.trim() ? settings.customPrefix.trim() : String(year);
        const nis = await nextNis(tx, prefix, settings.nisDigits);
        const academicYear = `${year}/${year + 1}`;
        const branchKey = input.branch;
        const programId = input.programId || String(reg.programId ?? "");

        // ── santri record ──
        const student = {
          id: nis, nis, name, gender: String(reg.gender ?? ""), branch: branchKey, class: input.className, room: input.room || "-",
          year: String(year), academicYear, status: "Aktif", program: programId || undefined, birthDate, address: String(reg.address ?? ""),
          prevSchool: String(reg.prevSchool ?? ""), guardianName: String(reg.guardianName ?? ""), guardianPhone: String(reg.guardianPhone ?? ""),
          registrationId: regId, enrolledAt: wibNow().toISOString().slice(0, 10),
        };
        await insertRecord(tx, "students", nis, student, { branchKey, nis }, user.id);

        // ── guardian record: one per family. A sibling's guardian (same phone or email) is linked, not copied. ──
        const phone = String(reg.guardianPhone ?? "").trim();
        const email = String(reg.guardianEmail ?? "").trim().toLowerCase();
        const g = input.guardian === "new" ? { rows: [] as { id: string; data: Json }[] } : await tx.execute<{ id: string; data: Json }>(sql`
          select id, data from records where collection = 'guardians'
            and ((${digitsOnly(phone)} <> '' and regexp_replace(coalesce(data->>'phone', ''), '\\D', '', 'g') = ${digitsOnly(phone)})
                 or (${email} <> '' and lower(data->>'email') = ${email}))
          limit 1 for update`);
        const existingGuardian = g.rows[0];
        let guardianId: string;
        if (existingGuardian) {
          guardianId = existingGuardian.id;
          const d = existingGuardian.data;
          const nisList = [...new Set([...(Array.isArray(d.childrenNis) ? (d.childrenNis as string[]) : []), nis])];
          const names = [...new Set([...String(d.children ?? "").split(",").map((s) => s.trim()).filter(Boolean), name])];
          await tx
            .update(records)
            .set({ data: { ...d, childrenNis: nisList, children: names.join(", ") }, updatedAt: sql`now()`, updatedBy: user.id })
            .where(and(eq(records.collection, "guardians"), eq(records.id, guardianId)));
        } else {
          guardianId = `WL-${nis}`;
          await insertRecord(
            tx, "guardians", guardianId,
            { id: guardianId, name: String(reg.guardianName ?? ""), phone, email, address: String(reg.address ?? ""), branch: branchKey, children: name, childrenNis: [nis] },
            { branchKey }, user.id,
          );
        }

        // ── logins (temporary passwords, must be changed at first sign-in) ──
        const studentPassword = temporaryPassword(settings.passwordLength);
        const guardianPassword = temporaryPassword(settings.passwordLength);
        await tx.insert(users).values({
          name, email: `santri-${nis}@akun.local`, username: nis, passwordHash: await hashPassword(studentPassword), role: "student",
          branchKey, studentNis: nis, avatar: initials(name), mustChangePassword: true,
        });
        // The guardian signs in with their phone (or email). The portal shows one santri per login, so a sibling's
        // guardian gets a second login, named after the new NIS, instead of losing access to the first child.
        const preferred = settings.guardianLogin === "email" && email ? email : digitsOnly(phone);
        const guardianLogin = preferred && !(await loginTaken(tx, preferred)) ? preferred : `w${nis}`;
        const guardianEmail = email && !(await loginTaken(tx, email)) ? email : `wali-${nis}@akun.local`;
        const guardianName = String(reg.guardianName ?? "") || `Wali ${name}`;
        await tx.insert(users).values({
          name: guardianName, email: guardianEmail, username: guardianLogin === guardianEmail ? null : guardianLogin,
          passwordHash: await hashPassword(guardianPassword), role: "guardian", branchKey, studentNis: nis, avatar: initials(guardianName), mustChangePassword: true,
        });

        // ── permanent virtual account ──
        let va: Json | null = null;
        if (provider.createFixedVa) {
          const r = await provider.createFixedVa({ externalId: nis, name, bank: settings.vaBank });
          va = { id: nis, nis, student: name, bank: r.bank, bankName: r.bankName, vaNumber: r.vaNumber, providerRef: r.providerRef, provider: provider.id, credit: 0, status: "Aktif", createdAt: new Date().toISOString() };
          await insertRecord(tx, "virtual_accounts", nis, va, { branchKey, nis }, user.id);
        }

        // ── WhatsApp message to the guardian ──
        const program = programId ? ((await tx.execute<{ title: string }>(sql`select data->>'title' as title from records where collection = 'programs' and id = ${programId} limit 1`)).rows[0]?.title ?? String(reg.program ?? "")) : String(reg.program ?? "");
        const branding = await readDoc(tx, "site_branding");
        const values = {
          wali: guardianName, santri: name, pesantren: String(branding?.institutionName ?? "pesantren"), program: program || "-", kelas: input.className, asrama: input.room || "-",
          nis, sandi_santri: studentPassword, akun_wali: guardianLogin, sandi_wali: guardianPassword,
          portal: settings.portalUrl || (origin ? `${origin}/login` : "/login"),
          bank: String(va?.bankName ?? "-"), va: String(va?.vaNumber ?? "(belum tersedia)"),
        };
        const msg = message(settings, values);
        const outboxId = `WA-${nis}-${Date.now().toString(36).toUpperCase()}`;
        const to = waNumber(phone);
        const sender = whatsappSender();
        const delivery = to ? await sender.send(to, msg.body) : { sent: false, error: "Nomor WhatsApp wali kosong." };
        const outbox = {
          id: outboxId, createdAt: new Date().toISOString(), to, recipient: guardianName, student: name, nis, registrationId: regId,
          purpose: "Akun & VA santri baru", channel: sender.id,
          status: delivery.sent ? "Terkirim" : delivery.error ? "Gagal" : "Menunggu",
          ...(delivery.error ? { error: delivery.error } : {}),
          ...(delivery.sent ? { body: msg.redacted, sentAt: new Date().toISOString(), sentBy: "Otomatis" } : { body: msg.body, bodyRedacted: msg.redacted }),
        };
        await insertRecord(tx, "wa_outbox", outboxId, outbox, { branchKey, nis }, user.id);

        // ── stamp the registration ──
        const acceptance = { nis, at: new Date().toISOString(), by: user.name, studentLogin: nis, guardianLogin, guardianId, vaNumber: va?.vaNumber ?? null, vaBank: va?.bankName ?? null, outboxId };
        const regPatch = { status: settings.acceptedStatus, acceptance, ...(programId ? { programId } : {}) };
        await tx
          .update(records)
          .set({ data: sql`${records.data} || ${JSON.stringify(regPatch)}::jsonb`, updatedAt: sql`now()`, updatedBy: user.id })
          .where(and(eq(records.collection, "registrations"), eq(records.id, regId)));

        await auditEntry(tx, user, "create", nis, `${name} diterima (NIS ${nis}, ${input.className}); akun santri & wali${va ? ` dan VA ${va.bankName} ${va.vaNumber}` : ""} dibuat`, { nis, class: input.className, room: input.room, branch: branchKey, guardianLogin, sibling: !!existingGuardian });

        return {
          nis, student: name, className: input.className, room: input.room, academicYear,
          studentLogin: nis, guardianLogin, siblingOf: existingGuardian ? String(existingGuardian.data.children ?? "") : null,
          va: va ? { bankName: va.bankName, vaNumber: va.vaNumber } : null,
          outbox: { id: outboxId, to, status: outbox.status, body: delivery.sent ? msg.redacted : msg.body, automatic: sender.automatic },
        };
      }),
    );
    if (!result.ok) return c.json({ error: result.error.message, ...result.error.extra }, result.error.status);
    return c.json(result.value);
  });

  app.post("/outbox/:id/sent", requirePermission("registrations.manage"), async (c) => {
    const id = c.req.param("id");
    const user = c.var.user;
    const out = await c.var.db.transaction(async (tx) => {
      const found = await tx.execute(sql`select data from records where collection = 'wa_outbox' and id = ${id} limit 1 for update`);
      const row = (found.rows[0] as { data: Json } | undefined)?.data;
      if (!row) return null;
      if (row.status === "Terkirim") return row;
      // Once sent, the passwords are no longer kept anywhere on the server.
      const { bodyRedacted, ...rest } = row;
      const data = { ...rest, body: typeof bodyRedacted === "string" ? bodyRedacted : row.body, status: "Terkirim", sentAt: new Date().toISOString(), sentBy: user.name };
      await tx.update(records).set({ data, updatedAt: sql`now()`, updatedBy: user.id }).where(and(eq(records.collection, "wa_outbox"), eq(records.id, id)));
      return data;
    });
    if (!out) return c.json({ error: "Pesan tidak ditemukan." }, 404);
    return c.json({ message: out });
  });

  app.post("/outbox/:id/resend", requirePermission("registrations.manage"), async (c) => {
    const id = c.req.param("id");
    const user = c.var.user;
    const origin = c.req.header("origin") ?? "";
    const result = await run(() =>
      c.var.db.transaction(async (tx) => {
        const found = await tx.execute(sql`select data, branch_key as "branchKey" from records where collection = 'wa_outbox' and id = ${id} limit 1 for update`);
        const old = found.rows[0] as { data: Json; branchKey: string | null } | undefined;
        if (!old) throw new AdmissionError("Pesan tidak ditemukan.", 404);
        const nis = String(old.data.nis ?? "");
        const regId = String(old.data.registrationId ?? "");
        const reg = (await tx.execute(sql`select data from records where collection = 'registrations' and id = ${regId} limit 1`)).rows[0] as { data: Json } | undefined;
        const acc = reg?.data.acceptance as Json | undefined;
        if (!acc) throw new AdmissionError("Data penerimaan santri ini tidak ditemukan.", 404);

        const settings = withAdmissionDefaults(await readDoc(tx, "admission_settings"));
        const accounts = await tx.select({ id: users.id, role: users.role }).from(users).where(eq(users.studentNis, nis));
        const studentUser = accounts.find((a) => a.role === "student");
        const guardianUser = accounts.find((a) => a.role === "guardian");
        if (!studentUser || !guardianUser) throw new AdmissionError("Akun santri atau wali untuk NIS ini tidak ditemukan.", 404);
        const studentPassword = temporaryPassword(settings.passwordLength);
        const guardianPassword = temporaryPassword(settings.passwordLength);
        for (const [u, pw] of [[studentUser, studentPassword], [guardianUser, guardianPassword]] as const) {
          await tx.update(users).set({ passwordHash: await hashPassword(pw), mustChangePassword: true, failedLogins: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(users.id, u.id));
          await tx.delete(sessions).where(eq(sessions.userId, u.id));
        }

        const student = (await tx.execute(sql`select data from records where collection = 'students' and nis = ${nis} limit 1`)).rows[0] as { data: Json } | undefined;
        const va = (await tx.execute(sql`select data from records where collection = 'virtual_accounts' and nis = ${nis} limit 1`)).rows[0] as { data: Json } | undefined;
        const branding = await readDoc(tx, "site_branding");
        const s = student?.data ?? {};
        const msg = message(settings, {
          wali: String(old.data.recipient ?? ""), santri: String(s.name ?? old.data.student ?? ""), pesantren: String(branding?.institutionName ?? "pesantren"),
          program: String(reg?.data.program ?? "-"), kelas: String(s.class ?? "-"), asrama: String(s.room ?? "-"),
          nis, sandi_santri: studentPassword, akun_wali: String(acc.guardianLogin ?? ""), sandi_wali: guardianPassword,
          portal: settings.portalUrl || (origin ? `${origin}/login` : "/login"),
          bank: String(va?.data.bankName ?? "-"), va: String(va?.data.vaNumber ?? "(belum tersedia)"),
        });
        // The old message no longer holds valid passwords.
        const { bodyRedacted, ...oldRest } = old.data;
        await tx
          .update(records)
          .set({ data: { ...oldRest, body: typeof bodyRedacted === "string" ? bodyRedacted : old.data.body, status: old.data.status === "Terkirim" ? "Terkirim" : "Diganti", replacedBy: `${id}-R` }, updatedAt: sql`now()` })
          .where(and(eq(records.collection, "wa_outbox"), eq(records.id, id)));
        const newId = `WA-${nis}-${Date.now().toString(36).toUpperCase()}`;
        const data = { ...oldRest, id: newId, createdAt: new Date().toISOString(), status: "Menunggu", body: msg.body, bodyRedacted: msg.redacted, purpose: "Kata sandi baru (kirim ulang)", sentAt: undefined, sentBy: undefined, error: undefined };
        await insertRecord(tx, "wa_outbox", newId, JSON.parse(JSON.stringify(data)), { branchKey: old.branchKey, nis }, user.id);
        await auditEntry(tx, user, "update", nis, `Kata sandi sementara akun santri & wali NIS ${nis} dibuat ulang untuk dikirim lagi`);
        return { id: newId, to: String(old.data.to ?? ""), body: msg.body, status: "Menunggu" };
      }),
    );
    if (!result.ok) return c.json({ error: result.error.message }, result.error.status);
    return c.json({ outbox: result.value });
  });

  /**
   * Gives every active santri without one a permanent VA (santri enrolled before VAs existed). Idempotent: santri
   * who already have a VA are skipped, so a second run creates nothing. Limited to the caller's branch unless global.
   */
  app.post("/va/backfill", requirePermission("payments.manage"), async (c) => {
    if (!provider.createFixedVa) return c.json({ error: "Payment gateway ini belum mendukung virtual account tetap." }, 409);
    const user = c.var.user;
    const settings = withAdmissionDefaults((await readDoc(c.var.db, "admission_settings")) as Partial<AdmissionSettings> | null);
    const created = await c.var.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('va:backfill'))`);
      const own = GLOBAL_ROLES.includes(user.role) ? null : user.branchId ?? "";
      const missing = (await tx.execute<{ nis: string; name: string; branch_key: string | null }>(sql`
        select s.data->>'nis' as nis, s.data->>'name' as name, s.branch_key
          from records s
         where s.collection = 'students' and s.data->>'status' = 'Aktif' and coalesce(s.data->>'nis', '') <> ''
           and (${own}::text is null or s.branch_key = ${own})
           and not exists (select 1 from records v where v.collection = 'virtual_accounts' and v.id = s.data->>'nis')
         order by s.data->>'nis'`)).rows;
      for (const s of missing) {
        const r = await provider.createFixedVa!({ externalId: s.nis, name: s.name, bank: settings.vaBank });
        const va = { id: s.nis, nis: s.nis, student: s.name, bank: r.bank, bankName: r.bankName, vaNumber: r.vaNumber, providerRef: r.providerRef, provider: provider.id, credit: 0, status: "Aktif", createdAt: new Date().toISOString() };
        await insertRecord(tx, "virtual_accounts", s.nis, va, { branchKey: s.branch_key, nis: s.nis }, user.id);
      }
      if (missing.length) await auditEntry(tx, user, "create", "virtual_accounts", `Virtual account dibuat untuk ${missing.length} santri aktif`, { count: missing.length });
      return missing.length;
    });
    return c.json({ created });
  });

  /** Sandbox only: a transfer arriving on the santri's VA, through the same code a real gateway callback uses. */
  app.post("/va/:nis/simulate", requirePermission("payments.manage"), async (c) => {
    if (!provider.simulated) return c.json({ error: "Simulasi hanya tersedia di mode sandbox." }, 403);
    const parsed = z.object({ amount: z.number().int().positive().max(100_000_000) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Isi nominal transfer (angka bulat)." }, 400);
    const nis = c.req.param("nis");
    const outcome = await c.var.db.transaction((tx) => applyFixedVaPayment(tx, { nis, amount: parsed.data.amount, reference: `SIM-${randomUUID().slice(0, 12).toUpperCase()}` }));
    if (!outcome) return c.json({ error: "Santri ini belum memiliki virtual account." }, 404);
    return c.json(outcome);
  });

  return app;
}
