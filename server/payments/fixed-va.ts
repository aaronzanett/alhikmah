import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { records } from "../db/schema";
import { notifyGuardian } from "../notify";
import { wibDate } from "./service";

/**
 * Money received on a santri's permanent virtual account (created on acceptance, see server/admissions.ts).
 *
 * The transfer, plus any credit left from earlier transfers, pays that santri's unpaid bills in due-date order,
 * whole bills only. What is left stays on the account as credit and is used by the next transfer. Everything runs
 * in one transaction that locks the account, and a transfer reference is applied once only, so a repeated callback
 * from the gateway can never pay twice.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Json = Record<string, unknown>;

export interface FixedVaPayment {
  nis: string;
  amount: number;
  /** The gateway's transfer id: the same transfer always carries the same reference. */
  reference: string;
  paidAt?: Date;
}

export interface FixedVaOutcome {
  duplicate: boolean;
  paidBills: { id: string; category: string; period: string; total: number }[];
  credit: number;
  ledgerId: string;
}

const billTotal = (b: Json) => Number(b.total ?? b.amount) || 0;

export async function applyFixedVaPayment(tx: Tx, p: FixedVaPayment): Promise<FixedVaOutcome | null> {
  const ledgerId = `VA-${p.reference}`;
  const found = await tx.execute(sql`select id, branch_key as "branchKey", data from records where collection = 'virtual_accounts' and nis = ${p.nis} limit 1 for update`);
  const va = found.rows[0] as { id: string; branchKey: string | null; data: Json } | undefined;
  if (!va) return null;

  const [seen] = await tx.select({ id: records.id }).from(records).where(and(eq(records.collection, "payments"), eq(records.id, ledgerId))).limit(1);
  if (seen) return { duplicate: true, paidBills: [], credit: Number(va.data.credit) || 0, ledgerId };

  const paidOn = wibDate(p.paidAt ?? new Date());
  let pool = p.amount + (Number(va.data.credit) || 0);
  const open = (
    await tx.execute(sql`
      select id, data from records
      where collection = 'bills' and nis = ${p.nis} and data->>'status' in ('Belum Bayar', 'Terlambat')
      order by data->>'dueDate' nulls last, id
      for update`)
  ).rows as { id: string; data: Json }[];

  const paidBills: FixedVaOutcome["paidBills"] = [];
  for (const bill of open) {
    const total = billTotal(bill.data);
    if (total <= 0) continue; // a zero bill (fully discounted) must not hold up the ones after it
    if (total > pool) break;
    pool -= total;
    paidBills.push({ id: bill.id, category: String(bill.data.category ?? ""), period: String(bill.data.period ?? ""), total });
    const patch = { status: "Lunas", paidAt: paidOn, paymentOrderId: ledgerId };
    await tx
      .update(records)
      .set({ data: sql`${records.data} || ${JSON.stringify(patch)}::jsonb`, updatedAt: sql`now()` })
      .where(and(eq(records.collection, "bills"), eq(records.id, bill.id)));
  }

  if (paidBills.length) {
    await notifyGuardian(tx, {
      trigger: "payment_success", nis: p.nis, ref: ledgerId, link: "/portal/bills",
      vars: { kategori: paidBills.map((b) => b.category || "Tagihan").join(", "), nominal: `Rp ${paidBills.reduce((t, b) => t + b.total, 0).toLocaleString("id-ID")}`, order_id: ledgerId },
    });
  }

  await tx
    .update(records)
    .set({ data: { ...va.data, credit: pool, lastPaymentAt: (p.paidAt ?? new Date()).toISOString() }, updatedAt: sql`now()` })
    .where(and(eq(records.collection, "virtual_accounts"), eq(records.id, va.id)));

  const [{ minPos }] = await tx.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, "payments"));
  await tx.insert(records).values({
    collection: "payments",
    id: ledgerId,
    data: {
      id: ledgerId,
      orderId: ledgerId,
      purpose: "fixed_va",
      referenceId: p.nis,
      student: va.data.student ?? "",
      nis: p.nis,
      branch: va.branchKey ?? "",
      base: p.amount,
      fee: 0,
      amount: p.amount,
      method: `VA ${va.data.bankName ?? ""}`.trim(),
      provider: va.data.provider ?? "",
      date: paidOn,
      status: "Sukses",
      bills: paidBills.map((b) => b.id),
      creditAfter: pool,
    },
    branchKey: va.branchKey,
    nis: p.nis,
    position: Number(minPos) - 1,
  });

  return { duplicate: false, paidBills, credit: pool, ledgerId };
}
