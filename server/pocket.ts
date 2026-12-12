import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { checkSpend } from "../src/lib/finance";
import { GLOBAL_ROLES } from "../src/types/auth";
import { requireAuth, requirePermission, type AuthEnv } from "./auth";
import { records } from "./db/schema";

/**
 * /api/pocket
 *   POST /charge   canteen cashier (`pocket_money.manage`): { token, amount, merchant } → charges a santri's pocket money.
 *
 * The token is what the cashier scans or types: the QR token, the card number or the NIS. A USB/Bluetooth QR or
 * card reader types into the field like a keyboard, so no extra driver is needed.
 *
 * Every rule (card active, per-transaction limit, daily limit, balance) is checked here, inside one transaction that
 * locks the account, so two tills charging the same card at once can never overspend it. Refused attempts are
 * recorded too, so the wali sees them in the portal.
 */
const body = z.object({
  token: z.string().trim().min(1).max(100),
  amount: z.number().int().positive().max(5_000_000),
  merchant: z.string().trim().min(1).max(100),
});

type Json = Record<string, unknown>;
const digits = (s: string) => s.replace(/\s/g, "");

export function pocketRoutes() {
  const app = new Hono<AuthEnv>();
  app.use(requireAuth, requirePermission("pocket_money.manage"));

  app.post("/charge", async (c) => {
    const parsed = body.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Isi token kartu, nominal (angka bulat) dan merchant." }, 400);
    const { token, amount, merchant } = parsed.data;
    const user = c.var.user;
    const global = GLOBAL_ROLES.includes(user.role);

    const result = await c.var.db.transaction(async (tx) => {
      const found = await tx.execute(sql`
        select id, nis, branch_key as "branchKey", data from records
        where collection = 'pocket_accounts'
          and (data->>'qrToken' = ${token} or replace(data->>'cardNumber', ' ', '') = ${digits(token)} or nis = ${token})
        limit 1
        for update`);
      const row = found.rows[0] as { id: string; nis: string; branchKey: string | null; data: Json } | undefined;
      if (!row) return { status: 404 as const, error: "Kartu / QR tidak dikenali." };
      if (!global && row.branchKey && user.branchId && row.branchKey !== user.branchId) {
        return { status: 403 as const, error: "Kartu ini terdaftar di cabang lain." };
      }
      const acct = row.data;
      const [{ spent }] = (
        await tx.execute(sql`
          select coalesce(sum((data->>'amount')::numeric), 0)::bigint as spent from records
          where collection = 'pocket_txs' and nis = ${row.nis}
            and data->>'type' = 'Belanja' and data->>'status' = 'Berhasil'
            and ((data->>'at')::timestamptz at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date`)
      ).rows as { spent: string }[];
      const account = {
        balance: Number(acct.balance) || 0,
        dailyLimit: Number(acct.dailyLimit) || 0,
        perTransactionLimit: Number(acct.perTransactionLimit) || 0,
        status: String(acct.status ?? "Aktif") as "Aktif" | "Diblokir",
      };
      const check = checkSpend(account, amount, Number(spent));

      const id = `PM-${randomUUID().slice(0, 10).toUpperCase()}`;
      const at = new Date().toISOString();
      const txData = {
        id,
        at,
        nis: row.nis,
        type: "Belanja",
        amount,
        merchant,
        operator: user.name,
        status: check.ok ? "Berhasil" : "Ditolak",
        ...(check.ok ? {} : { reason: check.reason }),
      };
      const [{ minPos }] = await tx.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, "pocket_txs"));
      await tx.insert(records).values({ collection: "pocket_txs", id, data: txData, branchKey: row.branchKey, nis: row.nis, position: Number(minPos) - 1, updatedBy: user.id });
      const balance = check.ok ? account.balance - amount : account.balance;
      if (check.ok) {
        await tx
          .update(records)
          .set({ data: { ...acct, balance }, updatedAt: sql`now()`, updatedBy: user.id })
          .where(and(eq(records.collection, "pocket_accounts"), eq(records.id, row.id)));
      }
      return { status: 200 as const, ok: check.ok, reason: check.ok ? undefined : check.reason, student: String(acct.student ?? ""), balance, remainingToday: check.remainingToday };
    });

    if ("error" in result) return c.json({ error: result.error }, result.status);
    const { status: _status, ...out } = result;
    return c.json(out);
  });

  /** Cash top-up at the office: adds to the balance on the server (never a value computed in the browser). */
  app.post("/topup", async (c) => {
    const parsed = z.object({ nis: z.string().trim().min(1).max(50), amount: z.number().int().positive().max(5_000_000) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Isi NIS dan nominal (angka bulat, maks. Rp 5.000.000)." }, 400);
    const { nis, amount } = parsed.data;
    const user = c.var.user;
    const global = GLOBAL_ROLES.includes(user.role);
    const result = await c.var.db.transaction(async (tx) => {
      const found = await tx.execute(sql`select id, nis, branch_key as "branchKey", data from records where collection = 'pocket_accounts' and nis = ${nis} limit 1 for update`);
      const row = found.rows[0] as { id: string; nis: string; branchKey: string | null; data: Json } | undefined;
      if (!row) return { status: 404 as const, error: "Akun uang saku tidak ditemukan." };
      if (!global && row.branchKey && user.branchId && row.branchKey !== user.branchId) return { status: 403 as const, error: "Akun ini terdaftar di cabang lain." };
      const before = Number(row.data.balance) || 0;
      const balance = before + amount;
      await tx
        .update(records)
        .set({ data: { ...row.data, balance }, updatedAt: sql`now()`, updatedBy: user.id })
        .where(and(eq(records.collection, "pocket_accounts"), eq(records.id, row.id)));
      const id = `PM-${randomUUID().slice(0, 10).toUpperCase()}`;
      const [{ minPos }] = await tx.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, "pocket_txs"));
      await tx.insert(records).values({
        collection: "pocket_txs",
        id,
        data: { id, at: new Date().toISOString(), nis, type: "Top Up", amount, merchant: "Setoran tunai", operator: user.name, status: "Berhasil" },
        branchKey: row.branchKey,
        nis,
        position: Number(minPos) - 1,
        updatedBy: user.id,
      });
      return { status: 200 as const, before, balance, branch: row.branchKey };
    });
    if ("error" in result) return c.json({ error: result.error }, result.status);
    return c.json({ ok: true, before: result.before, balance: result.balance });
  });

  return app;
}

/**
 * /api/savings
 *   POST /withdraw   (`savings.manage`) { nis, amount, description } → takes money out of a santri's savings.
 *
 * Balances and transaction lists are written only here and by confirmed online deposits (server/payments), inside a
 * transaction that locks the account, so a withdrawal can never overwrite a deposit that arrived meanwhile.
 */
export function savingsRoutes() {
  const app = new Hono<AuthEnv>();
  app.use(requireAuth, requirePermission("savings.manage"));

  app.post("/withdraw", async (c) => {
    const parsed = z
      .object({ nis: z.string().trim().min(1).max(50), amount: z.number().int().positive().max(100_000_000), description: z.string().trim().min(1).max(200) })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Isi nominal (angka bulat) dan keterangan." }, 400);
    const { nis, amount, description } = parsed.data;
    const user = c.var.user;
    const global = GLOBAL_ROLES.includes(user.role);
    const result = await c.var.db.transaction(async (tx) => {
      const found = await tx.execute(sql`select id, branch_key as "branchKey", data from records where collection = 'savings' and nis = ${nis} limit 1 for update`);
      const row = found.rows[0] as { id: string; branchKey: string | null; data: Json } | undefined;
      if (!row) return { status: 404 as const, error: "Rekening tabungan tidak ditemukan." };
      if (!global && row.branchKey && user.branchId && row.branchKey !== user.branchId) return { status: 403 as const, error: "Rekening ini terdaftar di cabang lain." };
      const before = Number(row.data.balance) || 0;
      if (amount > before) return { status: 409 as const, error: "Saldo tidak mencukupi." };
      const wib = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
      const entry = { id: `T-${randomUUID().slice(0, 10).toUpperCase()}`, date: wib, description, type: "withdraw", amount, operator: user.name };
      const txs = Array.isArray(row.data.transactions) ? (row.data.transactions as unknown[]) : [];
      const data = { ...row.data, balance: before - amount, transactions: [entry, ...txs] };
      await tx.update(records).set({ data, updatedAt: sql`now()`, updatedBy: user.id }).where(and(eq(records.collection, "savings"), eq(records.id, row.id)));
      return { status: 200 as const, before, account: data, entry };
    });
    if ("error" in result) return c.json({ error: result.error }, result.status);
    return c.json({ ok: true, before: result.before, account: result.account, transaction: result.entry });
  });

  return app;
}
