import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { chargeAmounts, registrationFeeFor, type FeeConfigLike } from "../../src/lib/payments/amounts";
import {
  canTransition,
  channelByCode,
  DEFAULT_PAYMENT_SETTINGS,
  LEDGER_STATUS,
  OPEN_AMOUNT_LIMITS,
  PAYMENT_PURPOSE_LABELS,
  PAYMENT_CHANNELS,
  type PaymentChannel,
  type PaymentConfigView,
  type PaymentInstructions,
  type PaymentIntentView,
  type PaymentPurpose,
  type PaymentSettings,
  type PaymentStatus,
} from "../../src/lib/payments/channels";
import { parseRupiah } from "../../src/lib/finance";
import { GLOBAL_ROLES, hasAnyPermission, type User } from "../../src/types/auth";
import type { Db } from "../db/client";
import { paymentEvents, paymentIntents, records, type PaymentIntentRow } from "../db/schema";
import { notifyGuardian } from "../notify";
import { PaymentError, type PaymentEvent, type PaymentProvider, type WebhookRequest } from "./provider";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Conn = Db | Tx;
type Json = Record<string, unknown>;

const DOC_ID = "_doc";
/** Calendar date in Indonesia (WIB), e.g. a payment at 00:30 WIB counts for that day, not the previous UTC day. */
export const wibDate = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
/** Provider id stored on manual-transfer payments (handled by the app, not a gateway). */
export const MANUAL_PROVIDER = "manual";

// ─── Settings ───

async function readDoc(db: Conn, collection: string): Promise<Json | null> {
  const [row] = await db.select({ data: records.data }).from(records).where(and(eq(records.collection, collection), eq(records.id, DOC_ID))).limit(1);
  return (row?.data as Json | undefined) ?? null;
}

export async function loadPaymentSettings(db: Conn): Promise<PaymentSettings> {
  const doc = (await readDoc(db, "payment_settings")) as Partial<PaymentSettings> | null;
  return {
    ...DEFAULT_PAYMENT_SETTINGS,
    ...(doc ?? {}),
    enabledChannels: Array.isArray(doc?.enabledChannels) ? doc.enabledChannels : DEFAULT_PAYMENT_SETTINGS.enabledChannels,
    bankAccounts: Array.isArray(doc?.bankAccounts) ? doc.bankAccounts : DEFAULT_PAYMENT_SETTINGS.bankAccounts,
    expiryHours: Math.min(Math.max(Number(doc?.expiryHours) || DEFAULT_PAYMENT_SETTINGS.expiryHours, 1), 24 * 7),
  };
}

/** Channels the payer may choose: enabled by the committee and supported by the connected gateway. */
export function availableChannels(provider: PaymentProvider, settings: PaymentSettings): PaymentChannel[] {
  return PAYMENT_CHANNELS.filter((c) => {
    if (!settings.enabledChannels.includes(c.code)) return false;
    if (c.type === "transfer") return settings.bankAccounts.some((a) => a.number.trim());
    return provider.supports(c);
  });
}

export async function paymentConfig(db: Db, provider: PaymentProvider): Promise<PaymentConfigView> {
  const settings = await loadPaymentSettings(db);
  return {
    provider: provider.id,
    providerLabel: provider.label,
    sandbox: provider.simulated,
    channels: availableChannels(provider, settings),
    expiryHours: settings.expiryHours,
    payerPaysFee: settings.payerPaysFee,
  };
}

// ─── What is being paid ───

/** Registration fee (Rupiah) for a registration record, or null when the committee has not set fees up. */
export async function registrationFeeAmount(db: Conn, reg: Json): Promise<number | null> {
  const config = (await readDoc(db, "psb_fee_config")) as FeeConfigLike | null;
  if (!config) return null;
  const programs = (await db.select({ data: records.data }).from(records).where(eq(records.collection, "programs"))).map((r) => r.data as Json);
  const program = programs.find((p) => p.id === reg.programId || p.title === reg.program);
  return parseRupiah(registrationFeeFor(config, program ? { id: String(program.id), title: String(program.title) } : undefined));
}

interface Payable {
  base: number;
  description: string;
  payerName: string;
  payerEmail: string | null;
  payerPhone: string | null;
  nis: string | null;
  branchKey: string | null;
  /** Name shown in the Payments ledger. */
  student: string;
}

const isGlobal = (u: User) => GLOBAL_ROLES.includes(u.role);
const onlyDigits = (s: unknown) => String(s ?? "").replace(/\D/g, "");

async function findRecord(db: Conn, collection: string, id: string) {
  const [row] = await db.select().from(records).where(and(eq(records.collection, collection), eq(records.id, id))).limit(1);
  return row ?? null;
}

async function findByNis(db: Conn, collection: string, nis: string, opts: { lock?: boolean } = {}) {
  const q = db.select().from(records).where(and(eq(records.collection, collection), eq(records.nis, nis))).limit(1);
  // Locked when the caller rewrites the row, so a canteen charge or withdrawal in flight cannot be overwritten.
  const [row] = opts.lock ? await q.for("update") : await q;
  return row ?? null;
}

/**
 * Works out the amount from the server's own data (never from the browser) and checks that the caller may pay it.
 * Registration fees may be paid without an account, but the caller must know the guardian's phone number.
 */
export async function resolvePayable(
  db: Conn,
  purpose: PaymentPurpose,
  referenceId: string,
  user: User | null,
  verify?: string,
  openAmount?: number,
): Promise<Payable> {
  if (purpose === "registration") {
    const row = await findRecord(db, "registrations", referenceId);
    if (!row) throw new PaymentError("Data pendaftaran tidak ditemukan.", 404);
    const reg = row.data as Json;
    const staff = user && hasAnyPermission(user.role, ["registrations.manage", "payments.manage"]);
    if (!staff) {
      const phone = onlyDigits(reg.guardianPhone);
      if (!phone || onlyDigits(verify) !== phone) throw new PaymentError("Data pendaftaran tidak ditemukan.", 404);
    }
    if (reg.paymentStatus === "Lunas") throw new PaymentError("Biaya pendaftaran ini sudah lunas.", 409);

    const base = await registrationFeeAmount(db, reg);
    if (base === null) throw new PaymentError("Biaya pendaftaran belum diatur panitia.", 409);
    if (!base) throw new PaymentError("Pendaftaran program ini tidak dipungut biaya.", 409);
    return {
      base,
      description: `Biaya pendaftaran ${String(reg.program ?? "")} — ${String(reg.studentName ?? "")}`.trim(),
      payerName: String(reg.guardianName ?? ""),
      payerEmail: (reg.guardianEmail as string) || null,
      payerPhone: (reg.guardianPhone as string) || null,
      nis: null,
      branchKey: row.branchKey,
      student: String(reg.studentName ?? ""),
    };
  }

  if (!user) throw new PaymentError("Silakan masuk terlebih dahulu.", 403);

  // Setoran tabungan / top up uang saku: only the wali/santri of that NIS, for an amount they choose.
  if (purpose === "savings" || purpose === "pocket_topup") {
    const family = user.role === "guardian" || user.role === "student";
    if (!family || !user.studentId || user.studentId !== referenceId) throw new PaymentError("Data santri tidak ditemukan.", 404);
    const amount = Math.round(Number(openAmount));
    if (!Number.isFinite(amount) || amount < OPEN_AMOUNT_LIMITS.min || amount > OPEN_AMOUNT_LIMITS.max) {
      throw new PaymentError(
        `Jumlah harus antara Rp ${OPEN_AMOUNT_LIMITS.min.toLocaleString("id-ID")} dan Rp ${OPEN_AMOUNT_LIMITS.max.toLocaleString("id-ID")}.`,
        422,
      );
    }
    const row = await findByNis(db, purpose === "savings" ? "savings" : "pocket_accounts", referenceId);
    if (!row) {
      throw new PaymentError(purpose === "savings" ? "Rekening tabungan santri belum dibuka. Hubungi bendahara." : "Akun uang saku santri belum dibuat.", 409);
    }
    const data = row.data as Json;
    const student = String(data.name ?? data.student ?? user.name);
    return {
      base: amount,
      description: `${PAYMENT_PURPOSE_LABELS[purpose]} — ${student}`,
      payerName: user.name,
      payerEmail: user.email,
      payerPhone: null,
      nis: referenceId,
      branchKey: row.branchKey,
      student,
    };
  }

  // Tagihan santri: the wali/santri of that NIS, or finance staff of that branch.
  const row = await findRecord(db, "bills", referenceId);
  if (!row) throw new PaymentError("Tagihan tidak ditemukan.", 404);
  const family = user.role === "guardian" || user.role === "student";
  const allowed = family
    ? !!user.studentId && row.nis === user.studentId
    : hasAnyPermission(user.role, ["bills.manage", "payments.manage"]) && (isGlobal(user) || !row.branchKey || row.branchKey === user.branchId);
  if (!allowed) throw new PaymentError("Tagihan tidak ditemukan.", 404);
  const bill = row.data as Json;
  if (bill.status === "Lunas") throw new PaymentError("Tagihan ini sudah lunas.", 409);
  const base = parseRupiah(bill.total as string);
  if (!base) throw new PaymentError("Jumlah tagihan tidak valid.", 422);
  return {
    base,
    description: `${String(bill.category ?? "Tagihan")} ${String(bill.period ?? "")} — ${String(bill.student ?? "")}`.trim(),
    payerName: family ? user.name : String(bill.student ?? ""),
    payerEmail: family ? user.email : null,
    payerPhone: null,
    nis: row.nis,
    branchKey: row.branchKey,
    student: String(bill.student ?? ""),
  };
}

/** What a guardian sees when continuing an unpaid registration (after proving the phone number). */
export async function lookupRegistration(db: Db, referenceId: string, verify: string) {
  const row = await findRecord(db, "registrations", referenceId.trim().toUpperCase());
  const reg = (row?.data ?? {}) as Json;
  const phone = onlyDigits(reg.guardianPhone);
  if (!row || !phone || onlyDigits(verify) !== phone) throw new PaymentError("Nomor pendaftaran atau nomor HP wali tidak cocok.", 404);
  const paid = reg.paymentStatus === "Lunas";
  const fee = paid ? null : await registrationFeeAmount(db, reg);
  return {
    id: row.id,
    studentName: String(reg.studentName ?? ""),
    program: String(reg.program ?? ""),
    status: String(reg.status ?? ""),
    paymentStatus: paid ? "Lunas" : "Belum Bayar",
    fee,
  };
}

// ─── Intents ───

export function toView(row: PaymentIntentRow): PaymentIntentView {
  return {
    id: row.id,
    orderId: row.orderId,
    purpose: row.purpose as PaymentPurpose,
    referenceId: row.referenceId,
    description: row.description,
    payerName: row.payerName,
    method: row.method,
    channelType: row.channelType as PaymentIntentView["channelType"],
    provider: row.provider,
    base: row.baseAmount,
    fee: row.feeAmount,
    total: row.totalAmount,
    status: row.status as PaymentStatus,
    instructions: row.instructions as PaymentInstructions,
    expiresAt: row.expiresAt.toISOString(),
    paidAt: row.paidAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

const ORDER_PREFIX: Record<PaymentPurpose, string> = { registration: "PSB", bill: "TGH", savings: "TAB", pocket_topup: "SAKU" };

export function newOrderId(purpose: PaymentPurpose, now = new Date()) {
  const ymd = wibDate(now).replace(/-/g, "");
  return `${ORDER_PREFIX[purpose]}-${ymd}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

function manualInstructions(settings: PaymentSettings, total: number, orderId: string): PaymentInstructions {
  return {
    type: "transfer",
    accounts: settings.bankAccounts.filter((a) => a.number.trim()),
    steps: [
      `Transfer tepat Rp ${total.toLocaleString("id-ID")} ke salah satu rekening di atas.`,
      `Tulis kode ${orderId} pada berita/catatan transfer.`,
      'Setelah transfer, tekan "Saya sudah transfer". Bendahara akan memeriksa mutasi rekening (maks. 1×24 jam kerja).',
    ],
  };
}

export interface CreateIntentInput {
  purpose: PaymentPurpose;
  referenceId: string;
  method: string;
  /** Guardian's phone number, required to pay a registration fee without an account. */
  verify?: string;
  /** Amount chosen by the payer, for savings deposits and pocket-money top-ups only. */
  amount?: number;
}

/**
 * Starts a payment, or returns the open one for the same record and channel.
 * An open payment on another channel is cancelled first, so a record never has two payable charges.
 */
export async function createIntent(db: Db, provider: PaymentProvider, user: User | null, input: CreateIntentInput): Promise<PaymentIntentView> {
  const settings = await loadPaymentSettings(db);
  const channel = channelByCode(input.method);
  if (!channel || !availableChannels(provider, settings).some((c) => c.code === channel.code)) {
    throw new PaymentError("Metode pembayaran ini tidak tersedia.", 400);
  }
  const payable = await resolvePayable(db, input.purpose, input.referenceId, user, input.verify, input.amount);
  await expireStale(db, provider, input.purpose, input.referenceId);

  const open = await db
    .select()
    .from(paymentIntents)
    .where(and(eq(paymentIntents.purpose, input.purpose), eq(paymentIntents.referenceId, input.referenceId), inArray(paymentIntents.status, ["pending", "review", "paid"])))
    .orderBy(desc(paymentIntents.createdAt));
  if (open.some((i) => i.status === "paid")) throw new PaymentError("Pembayaran ini sudah lunas.", 409);
  if (open.some((i) => i.status === "review")) throw new PaymentError("Bukti transfer sedang diverifikasi bendahara. Mohon tunggu.", 409);
  const same = open.find((i) => i.method === channel.code);
  if (same && same.totalAmount === chargeAmounts(payable.base, { payerPaysFee: settings.payerPaysFee, manual: channel.type === "transfer" }).total) {
    return toView(same);
  }
  for (const other of open) await changeStatus(db, provider, other.id, "cancelled");

  const manual = channel.type === "transfer";
  const amounts = chargeAmounts(payable.base, { payerPaysFee: settings.payerPaysFee, manual });
  const orderId = newOrderId(input.purpose);
  let expiresAt = new Date(Date.now() + settings.expiryHours * 3600_000);
  let providerRef: string | null = null;
  let instructions: PaymentInstructions;

  if (manual) {
    instructions = manualInstructions(settings, amounts.total, orderId);
  } else {
    try {
      const charge = await provider.createCharge({
        orderId,
        amount: amounts.total,
        channel,
        description: payable.description,
        customer: { name: payable.payerName, email: payable.payerEmail, phone: payable.payerPhone },
        expiresAt,
      });
      providerRef = charge.providerRef;
      instructions = charge.instructions;
      if (charge.expiresAt) expiresAt = charge.expiresAt;
    } catch (e) {
      console.error("payment provider createCharge failed", e);
      throw new PaymentError("Gateway pembayaran tidak dapat dihubungi. Coba metode lain atau beberapa saat lagi.", 502);
    }
  }

  const row = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(paymentIntents)
      .values({
        orderId,
        purpose: input.purpose,
        referenceId: input.referenceId,
        nis: payable.nis,
        branchKey: payable.branchKey,
        payerName: payable.payerName,
        payerEmail: payable.payerEmail,
        payerPhone: payable.payerPhone,
        description: payable.description,
        provider: manual ? MANUAL_PROVIDER : provider.id,
        method: channel.code,
        channelType: channel.type,
        providerRef,
        baseAmount: amounts.base,
        feeAmount: amounts.fee,
        totalAmount: amounts.total,
        instructions,
        expiresAt,
        createdBy: user?.id ?? null,
      })
      .returning();
    await writeLedger(tx, created, payable.student);
    return created;
  });
  return toView(row);
}

/** Mirrors a payment into the Payments ledger (`payments` collection) that Admin › Pembayaran lists. */
async function writeLedger(tx: Tx, intent: PaymentIntentRow, student?: string) {
  const channel = channelByCode(intent.method);
  const prev = await findRecord(tx, "payments", intent.orderId);
  const data = {
    ...((prev?.data as Json | undefined) ?? {}),
    id: intent.orderId,
    orderId: intent.orderId,
    intentId: intent.id,
    purpose: intent.purpose,
    referenceId: intent.referenceId,
    student: student ?? (prev?.data as Json | undefined)?.student ?? intent.payerName,
    nis: intent.nis ?? "",
    branch: intent.branchKey ?? "",
    base: intent.baseAmount,
    fee: intent.feeAmount,
    amount: intent.totalAmount,
    method: channel?.short ?? intent.method,
    provider: intent.provider,
    date: wibDate(intent.paidAt ?? intent.createdAt),
    status: LEDGER_STATUS[intent.status as PaymentStatus],
    gatewayStatus: intent.status,
  };
  if (prev) {
    await tx.update(records).set({ data, updatedAt: sql`now()` }).where(and(eq(records.collection, "payments"), eq(records.id, intent.orderId)));
  } else {
    const [{ minPos }] = await tx.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, "payments"));
    await tx.insert(records).values({ collection: "payments", id: intent.orderId, data, branchKey: intent.branchKey, nis: intent.nis, position: Number(minPos) - 1 });
  }
}

/**
 * Applies a payment that just became paid. Called once per payment (`paid` is final), inside the status change's
 * transaction, so money is never credited twice.
 */
async function settleReference(tx: Tx, intent: PaymentIntentRow) {
  const paidAt = intent.paidAt ?? new Date();
  const paidOn = wibDate(paidAt);
  const channel = channelByCode(intent.method)?.short ?? intent.method;

  if (intent.purpose === "savings") {
    const row = await findByNis(tx, "savings", intent.referenceId, { lock: true });
    if (!row) return console.error(`payment ${intent.orderId}: savings account ${intent.referenceId} not found; credit by hand`);
    const data = row.data as Json;
    const txs = Array.isArray(data.transactions) ? (data.transactions as Json[]) : [];
    if (txs.some((t) => t.id === intent.orderId)) return;
    const deposit = { id: intent.orderId, date: paidOn, description: `Setoran online via ${channel} (${intent.orderId})`, type: "deposit", amount: intent.baseAmount, operator: "Pembayaran online" };
    await tx
      .update(records)
      .set({ data: { ...data, transactions: [deposit, ...txs], balance: (Number(data.balance) || 0) + intent.baseAmount }, updatedAt: sql`now()` })
      .where(and(eq(records.collection, "savings"), eq(records.id, row.id)));
    return;
  }

  if (intent.purpose === "pocket_topup") {
    const row = await findByNis(tx, "pocket_accounts", intent.referenceId, { lock: true });
    if (!row) return console.error(`payment ${intent.orderId}: pocket account ${intent.referenceId} not found; credit by hand`);
    if (await findRecord(tx, "pocket_txs", intent.orderId)) return;
    const data = row.data as Json;
    await tx
      .update(records)
      .set({ data: { ...data, balance: (Number(data.balance) || 0) + intent.baseAmount }, updatedAt: sql`now()` })
      .where(and(eq(records.collection, "pocket_accounts"), eq(records.id, row.id)));
    const [{ minPos }] = await tx.select({ minPos: sql<number>`coalesce(min(${records.position}), 0)` }).from(records).where(eq(records.collection, "pocket_txs"));
    await tx.insert(records).values({
      collection: "pocket_txs",
      id: intent.orderId,
      data: {
        id: intent.orderId,
        at: paidAt.toISOString(),
        nis: intent.referenceId,
        type: "Top Up",
        amount: intent.baseAmount,
        merchant: `Top up online · ${channel}`,
        operator: "Pembayaran online",
        status: "Berhasil",
      },
      branchKey: row.branchKey,
      nis: intent.referenceId,
      position: Number(minPos) - 1,
    });
    return;
  }

  const patch =
    intent.purpose === "registration"
      ? { paymentStatus: "Lunas", paymentOrderId: intent.orderId }
      : { status: "Lunas", paidAt: paidOn, paymentOrderId: intent.orderId };
  const collection = intent.purpose === "registration" ? "registrations" : "bills";
  const [updated] = await tx
    .update(records)
    .set({ data: sql`${records.data} || ${JSON.stringify(patch)}::jsonb`, updatedAt: sql`now()` })
    .where(and(eq(records.collection, collection), eq(records.id, intent.referenceId)))
    .returning({ nis: records.nis, data: records.data });
  if (collection === "bills" && updated?.nis) {
    const bill = updated.data as Json;
    await notifyGuardian(tx, {
      trigger: "payment_success", nis: updated.nis, ref: intent.orderId, link: "/portal/bills",
      vars: { kategori: String(bill.category ?? "Tagihan"), nominal: formatIdr(intent.baseAmount), order_id: intent.orderId },
    });
  }
}

const formatIdr = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

/**
 * The one place a payment's status changes. Locks the row, checks the transition, then updates the ledger and,
 * when paid, the record it pays for. Returns the (possibly unchanged) intent.
 */
export async function changeStatus(
  db: Db,
  provider: PaymentProvider | null,
  intentId: string,
  to: PaymentStatus,
  opts: { paidAt?: Date; tx?: Tx } = {},
): Promise<PaymentIntentRow | null> {
  const run = async (tx: Tx) => {
    const [intent] = await tx.select().from(paymentIntents).where(eq(paymentIntents.id, intentId)).for("update");
    if (!intent) return null;
    if (!canTransition(intent.status as PaymentStatus, to)) return intent;
    const [updated] = await tx
      .update(paymentIntents)
      .set({ status: to, paidAt: to === "paid" ? (opts.paidAt ?? new Date()) : intent.paidAt, updatedAt: new Date() })
      .where(eq(paymentIntents.id, intentId))
      .returning();
    if (to === "paid") await settleReference(tx, updated);
    await writeLedger(tx, updated);
    return updated;
  };
  const result = opts.tx ? await run(opts.tx) : await db.transaction(run);
  // Best effort: also void the charge at the gateway so it can no longer be paid.
  if (result && to === "cancelled" && provider?.cancelCharge && result.providerRef && result.provider === provider.id) {
    provider.cancelCharge(result.providerRef).catch((e) => console.error("payment provider cancelCharge failed", e));
  }
  return result;
}

/** Marks unpaid charges past their expiry as expired (checked lazily whenever a payment is read). */
export async function expireStale(db: Db, provider: PaymentProvider | null, purpose?: string, referenceId?: string) {
  const stale = await db
    .select({ id: paymentIntents.id })
    .from(paymentIntents)
    .where(
      and(
        eq(paymentIntents.status, "pending"),
        sql`${paymentIntents.expiresAt} < now()`,
        purpose ? eq(paymentIntents.purpose, purpose) : undefined,
        referenceId ? eq(paymentIntents.referenceId, referenceId) : undefined,
      ),
    );
  for (const s of stale) await changeStatus(db, provider, s.id, "expired");
}

export async function getIntent(db: Db, provider: PaymentProvider, id: string): Promise<PaymentIntentRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  let [row] = await db.select().from(paymentIntents).where(eq(paymentIntents.id, id)).limit(1);
  if (!row) return null;
  if (row.status === "pending" && row.expiresAt.getTime() < Date.now()) {
    row = (await changeStatus(db, provider, row.id, "expired")) ?? row;
  }
  return row;
}

/** Open payments staff should look at (manual transfers waiting for verification), within the user's branch. */
export async function listIntents(db: Db, user: User, status: PaymentStatus[]) {
  const rows = await db
    .select()
    .from(paymentIntents)
    .where(
      and(
        inArray(paymentIntents.status, status),
        isGlobal(user) ? undefined : or(isNull(paymentIntents.branchKey), eq(paymentIntents.branchKey, user.branchId ?? "")),
      ),
    )
    .orderBy(desc(paymentIntents.updatedAt))
    .limit(200);
  return rows.map(toView);
}

// ─── Webhooks ───

export interface WebhookOutcome {
  ok: boolean;
  duplicate?: boolean;
  intent?: PaymentIntentRow | null;
  event?: PaymentEvent;
  note?: string;
}

/**
 * Handles a gateway notification: verify the signature, record the event once (repeats are ignored), check the
 * amount, then move the payment to its new status.
 */
export async function handleWebhook(db: Db, provider: PaymentProvider, req: WebhookRequest): Promise<WebhookOutcome> {
  if (!(await provider.verifyWebhook(req))) throw new PaymentError("Tanda tangan webhook tidak valid.", 403);
  let event: PaymentEvent;
  try {
    event = provider.parseWebhook(req);
  } catch {
    throw new PaymentError("Isi webhook tidak dikenali.", 400);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(req.rawBody);
  } catch {
    payload = { raw: req.rawBody };
  }

  return db.transaction(async (tx) => {
    const [intent] = await tx.select().from(paymentIntents).where(eq(paymentIntents.orderId, event.orderId)).for("update");
    const [inserted] = await tx
      .insert(paymentEvents)
      .values({ provider: provider.id, eventId: event.eventId, intentId: intent?.id ?? null, status: event.status, payload })
      .onConflictDoNothing()
      .returning({ id: paymentEvents.id });
    if (!inserted) return { ok: true, duplicate: true, intent, event };
    if (!intent) return { ok: true, intent: null, event, note: "unknown order" };
    if (intent.provider !== provider.id) return { ok: true, intent, event, note: "order belongs to another provider" };

    // A paid event must say how much was paid; one that does not is held for review like a short payment.
    if (event.status === "paid" && (event.amount === undefined || event.amount < intent.totalAmount)) {
      console.error(`payment ${intent.orderId}: paid ${event.amount} but ${intent.totalAmount} was due; left for review`);
      return { ok: true, intent, event, note: "amount mismatch" };
    }
    const updated = await changeStatus(db, provider, intent.id, event.status, { paidAt: event.paidAt, tx });
    return { ok: true, intent: updated, event };
  });
}
