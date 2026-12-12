/**
 * Pure finance rules (billing, service fee, savings, pocket money, honorarium).
 * Kept framework-free so the same functions can move to the backend unchanged
 * and are covered by unit tests in src/lib/finance.test.ts.
 *
 * All money is integer Rupiah. Never use floats for stored amounts.
 */

export type Rupiah = number;

export function assertRupiah(value: number, label = "amount"): Rupiah {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new Error(`${label} must be a whole number of Rupiah`);
  }
  if (value < 0) throw new Error(`${label} cannot be negative`);
  return value;
}

export function formatRupiah(value: number): string {
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
}

/** Parse "600.000", "Rp 600.000", "600000" → 600000. Non-numeric input → 0. */
export function parseRupiah(input: string | number | undefined | null): Rupiah {
  if (typeof input === "number") return Math.round(input);
  if (!input) return 0;
  const digits = String(input).replace(/[^\d-]/g, "");
  const n = parseInt(digits, 10);
  return Number.isNaN(n) ? 0 : n;
}

// ─────────────────────────── Billing ───────────────────────────

export type Discount =
  | { type: "none" }
  | { type: "nominal"; value: Rupiah }
  | { type: "percent"; value: number }; // 0–100

export interface BillAmounts {
  amount: Rupiah;
  discount: Rupiah;
  total: Rupiah;
}

/** Applies a discount; the discount can never exceed the bill amount. */
export function calculateBill(amount: Rupiah, discount: Discount = { type: "none" }): BillAmounts {
  assertRupiah(amount);
  let d = 0;
  if (discount.type === "nominal") d = assertRupiah(discount.value, "discount");
  if (discount.type === "percent") {
    if (discount.value < 0 || discount.value > 100) throw new Error("percent discount must be 0–100");
    d = Math.round((amount * discount.value) / 100);
  }
  d = Math.min(d, amount);
  return { amount, discount: d, total: amount - d };
}

export type BillStatus = "Lunas" | "Belum Bayar" | "Terlambat";

/** Status relative to `today` (YYYY-MM-DD). A bill due today is not yet late. */
export function billStatus(bill: { dueDate: string; paidAt?: string | null }, today: string): BillStatus {
  if (bill.paidAt) return "Lunas";
  return today > bill.dueDate ? "Terlambat" : "Belum Bayar";
}

export interface BillingStudent {
  nis: string;
  name: string;
  branch: string;
  status: string;
}

export interface GeneratedBill {
  id: string;
  nis: string;
  student: string;
  branch: string;
  category: string;
  period: string; // YYYY-MM
  amount: Rupiah;
  discount: Rupiah;
  total: Rupiah;
  dueDate: string; // YYYY-MM-DD
  status: BillStatus;
}

export interface MonthlyBillOptions {
  category: string;
  period: string; // YYYY-MM
  amount: Rupiah;
  dueDay: number; // day of month, clamped to month length
  /** Per-student discounts keyed by NIS (e.g. sibling or scholarship discounts). */
  discounts?: Record<string, Discount>;
  /** Per-student amounts keyed by NIS (e.g. SPP of the santri's program); others pay `amount`. */
  amounts?: Record<string, Rupiah>;
  /** Existing bills used to avoid generating duplicates for the same student/category/period. */
  existing?: { nis: string; category: string; period: string }[];
}

function daysInMonth(period: string): number {
  const [y, m] = period.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Generates recurring monthly bills (e.g. SPP) for every *active* student.
 * Idempotent: students who already have a bill for the same category+period are skipped.
 */
export function generateMonthlyBills(students: BillingStudent[], opts: MonthlyBillOptions): GeneratedBill[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(opts.period)) throw new Error("period must be YYYY-MM");
  assertRupiah(opts.amount);
  const day = Math.min(Math.max(1, Math.floor(opts.dueDay)), daysInMonth(opts.period));
  const dueDate = `${opts.period}-${String(day).padStart(2, "0")}`;
  const taken = new Set((opts.existing ?? []).map((b) => `${b.nis}|${b.category}|${b.period}`));

  return students
    .filter((s) => s.status === "Aktif")
    .filter((s) => !taken.has(`${s.nis}|${opts.category}|${opts.period}`))
    .map((s) => {
      const { amount, discount, total } = calculateBill(assertRupiah(opts.amounts?.[s.nis] ?? opts.amount), opts.discounts?.[s.nis]);
      return {
        id: `BLL-${opts.period.replace("-", "")}-${s.nis}-${opts.category.replace(/\s+/g, "").toUpperCase()}`,
        nis: s.nis,
        student: s.name,
        branch: s.branch,
        category: opts.category,
        period: opts.period,
        amount,
        discount,
        total,
        dueDate,
        status: "Belum Bayar" as const,
      };
    });
}

export interface BillSummary {
  count: number;
  billed: Rupiah;
  collected: Rupiah;
  outstanding: Rupiah;
  overdueCount: number;
  collectionRate: number; // 0–100, 1 decimal
}

export function summarizeBills(bills: { total: Rupiah; status: BillStatus }[]): BillSummary {
  const billed = bills.reduce((s, b) => s + b.total, 0);
  const collected = bills.filter((b) => b.status === "Lunas").reduce((s, b) => s + b.total, 0);
  return {
    count: bills.length,
    billed,
    collected,
    outstanding: billed - collected,
    overdueCount: bills.filter((b) => b.status === "Terlambat").length,
    collectionRate: billed === 0 ? 0 : Math.round((collected / billed) * 1000) / 10,
  };
}

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-03" → "Mar 2026". */
export function monthLabel(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return y && m >= 1 && m <= 12 ? `${MONTHS_ID[m - 1]} ${y}` : period;
}

export interface BillPeriodRow {
  period: string;
  label: string;
  /** Rupiah of bills already paid / still open in that billing period. */
  paid: Rupiah;
  unpaid: Rupiah;
  paidCount: number;
  unpaidCount: number;
}

/** Paid vs. open bills per billing period (`YYYY-MM`), the latest `limit` periods that have bills, oldest first. */
export function billsByPeriod(bills: { period: string; total: Rupiah; status: BillStatus }[], limit = 6): BillPeriodRow[] {
  const map = new Map<string, BillPeriodRow>();
  for (const b of bills) {
    if (!/^\d{4}-\d{2}$/.test(b.period)) continue;
    const row = map.get(b.period) ?? { period: b.period, label: monthLabel(b.period), paid: 0, unpaid: 0, paidCount: 0, unpaidCount: 0 };
    if (b.status === "Lunas") {
      row.paid += b.total;
      row.paidCount++;
    } else {
      row.unpaid += b.total;
      row.unpaidCount++;
    }
    map.set(b.period, row);
  }
  return [...map.values()].sort((a, b) => a.period.localeCompare(b.period)).slice(-limit);
}

/** Number of bills in each status. */
export function billStatusCounts(bills: { status: BillStatus }[]): Record<BillStatus, number> {
  const out: Record<BillStatus, number> = { Lunas: 0, "Belum Bayar": 0, Terlambat: 0 };
  for (const b of bills) if (b.status in out) out[b.status]++;
  return out;
}

export interface LedgerRow {
  date: string;
  status: string;
  base?: string | number;
  fee?: string | number;
  amount?: string | number;
}

export interface LedgerMonth {
  month: string;
  label: string;
  /** Money received (what payers paid, fee included). */
  received: Rupiah;
  /** Of which: service fee. */
  fee: Rupiah;
  count: number;
}

/** Successful payments in the ledger, totalled per calendar month (newest first). */
export function ledgerByMonth(rows: LedgerRow[]): LedgerMonth[] {
  const map = new Map<string, LedgerMonth>();
  for (const r of rows) {
    if (r.status !== "Sukses" || !/^\d{4}-\d{2}/.test(r.date)) continue;
    const month = r.date.slice(0, 7);
    const fee = parseRupiah(r.fee);
    const received = r.amount !== undefined && r.amount !== "" ? parseRupiah(r.amount) : parseRupiah(r.base) + fee;
    const m = map.get(month) ?? { month, label: monthLabel(month), received: 0, fee: 0, count: 0 };
    m.received += received;
    m.fee += fee;
    m.count++;
    map.set(month, m);
  }
  return [...map.values()].sort((a, b) => b.month.localeCompare(a.month));
}

// ─────────────────────── Platform service fee ───────────────────────

export interface ServiceFeeConfig {
  /** Fixed fee added to every online payment. */
  flat: Rupiah;
  /** Optional proportional component in percent (e.g. 0.05 = 0.05%). */
  percent: number;
  /** Lower bound of the fee. */
  min: Rupiah;
  /** Upper bound of the fee (README: the guardian pays base + Rp 500–900). */
  max: Rupiah;
}

export const DEFAULT_SERVICE_FEE: ServiceFeeConfig = { flat: 500, percent: 0.05, min: 500, max: 900 };

/** Micro-fee charged on top of the bill; the base amount always goes to the institution. */
export function calculateServiceFee(base: Rupiah, config: ServiceFeeConfig = DEFAULT_SERVICE_FEE): Rupiah {
  assertRupiah(base, "base");
  if (config.min > config.max) throw new Error("fee min cannot exceed max");
  if (base === 0) return 0;
  const raw = config.flat + Math.round((base * config.percent) / 100);
  return Math.min(config.max, Math.max(config.min, raw));
}

export interface PaymentBreakdown {
  base: Rupiah;
  fee: Rupiah;
  totalCharged: Rupiah;
  institutionReceives: Rupiah;
  platformRevenue: Rupiah;
}

export function paymentBreakdown(base: Rupiah, config: ServiceFeeConfig = DEFAULT_SERVICE_FEE): PaymentBreakdown {
  const fee = calculateServiceFee(base, config);
  return { base, fee, totalCharged: base + fee, institutionReceives: base, platformRevenue: fee };
}

// ─────────────────────────── Savings ───────────────────────────

export interface SavingsTx {
  id: string;
  date: string; // YYYY-MM-DD
  type: "deposit" | "withdraw";
  amount: Rupiah;
}

export function computeBalance(txs: SavingsTx[]): Rupiah {
  return txs.reduce((sum, t) => (t.type === "deposit" ? sum + t.amount : sum - t.amount), 0);
}

/**
 * Validates and applies a transaction. Withdrawals may not overdraw the account.
 * Returns the new balance; throws with a user-facing (Indonesian) message on failure.
 */
export function applySavingsTx(balance: Rupiah, tx: Pick<SavingsTx, "type" | "amount">): Rupiah {
  if (!Number.isInteger(tx.amount) || tx.amount <= 0) throw new Error("Nominal harus lebih dari 0");
  if (tx.type === "withdraw" && tx.amount > balance) throw new Error("Saldo tidak mencukupi");
  return tx.type === "deposit" ? balance + tx.amount : balance - tx.amount;
}

/** Running balance after each transaction, in chronological order (oldest first). */
export function runningBalances(txs: SavingsTx[]): { tx: SavingsTx; balance: Rupiah }[] {
  const sorted = [...txs].sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)));
  let bal = 0;
  return sorted.map((tx) => {
    bal = tx.type === "deposit" ? bal + tx.amount : bal - tx.amount;
    return { tx, balance: bal };
  });
}

// ─────────────────────── Pocket money (uang saku) ───────────────────────

export interface PocketAccount {
  balance: Rupiah;
  dailyLimit: Rupiah;
  perTransactionLimit: Rupiah;
  status: "Aktif" | "Diblokir";
}

export interface SpendCheck {
  ok: boolean;
  reason?: string;
  remainingToday: Rupiah;
}

/** Validates a canteen purchase against status, balance, per-transaction and daily limits. */
export function checkSpend(account: PocketAccount, amount: Rupiah, spentToday: Rupiah): SpendCheck {
  const remainingToday = Math.max(0, account.dailyLimit - spentToday);
  if (account.status !== "Aktif") return { ok: false, reason: "Kartu diblokir", remainingToday };
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: "Nominal tidak valid", remainingToday };
  if (amount > account.perTransactionLimit) return { ok: false, reason: "Melebihi batas per transaksi", remainingToday };
  if (amount > remainingToday) return { ok: false, reason: "Melebihi batas harian", remainingToday };
  if (amount > account.balance) return { ok: false, reason: "Saldo tidak mencukupi", remainingToday };
  return { ok: true, remainingToday: remainingToday - amount };
}

// ─────────────────────── Teacher honorarium ───────────────────────

export interface HonorariumInput {
  sessionsTaught: number;
  ratePerSession: Rupiah;
  fixedAllowance: Rupiah;
  /** Extra duties (wali kelas, musyrif, piket) paid per month. */
  extraAllowance?: Rupiah;
  /** Unexcused absences are deducted at the session rate. */
  unexcusedAbsences?: number;
  otherDeductions?: Rupiah;
}

export interface HonorariumResult {
  teaching: Rupiah;
  allowances: Rupiah;
  deductions: Rupiah;
  net: Rupiah;
}

export function calculateHonorarium(input: HonorariumInput): HonorariumResult {
  const teaching = Math.max(0, input.sessionsTaught) * input.ratePerSession;
  const allowances = input.fixedAllowance + (input.extraAllowance ?? 0);
  const deductions = (input.unexcusedAbsences ?? 0) * input.ratePerSession + (input.otherDeductions ?? 0);
  return { teaching, allowances, deductions, net: Math.max(0, teaching + allowances - deductions) };
}

// ─── Monthly finance report (dashboard) ───

/** "2026-03" shifted by `delta` months → "2026-01" for -2. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export interface ReportBill {
  period: string;
  total: Rupiah;
  status: BillStatus;
  category?: string;
  student?: string;
  nis?: string;
  dueDate?: string;
  id?: string;
}

export interface MonthReport {
  month: string;
  label: string;
  /** Money the pondok received this month (successful payments, service fee excluded). */
  income: Rupiah;
  incomeCount: number;
  expenses: Rupiah;
  expenseCount: number;
  /** Bills whose billing period is this month. */
  bills: BillSummary;
  byCategory: { category: string; billed: Rupiah; collected: Rupiah; outstanding: Rupiah; count: number }[];
  /** Open bills of this period, the largest first. */
  unpaid: ReportBill[];
}

const inMonth = (date: string | undefined, month: string) => typeof date === "string" && date.slice(0, 7) === month;

/**
 * Everything the dashboard shows for one calendar month: money in (Payments ledger, by payment date), money out
 * (Expenses, by date) and the bills of that billing period with how much of them is paid.
 */
export function monthReport(
  month: string,
  data: { payments: LedgerRow[]; expenses: { date: string; amount: string | number }[]; bills: ReportBill[] },
): MonthReport {
  const paid = data.payments.filter((p) => p.status === "Sukses" && inMonth(p.date, month));
  const spent = data.expenses.filter((e) => inMonth(e.date, month));
  const bills = data.bills.filter((b) => b.period === month);
  const cats = new Map<string, MonthReport["byCategory"][number]>();
  for (const b of bills) {
    const key = b.category || "Lainnya";
    const c = cats.get(key) ?? { category: key, billed: 0, collected: 0, outstanding: 0, count: 0 };
    c.billed += b.total;
    c.count++;
    if (b.status === "Lunas") c.collected += b.total;
    else c.outstanding += b.total;
    cats.set(key, c);
  }
  return {
    month,
    label: monthLabel(month),
    income: paid.reduce((s, p) => s + parseRupiah(p.base), 0),
    incomeCount: paid.length,
    expenses: spent.reduce((s, e) => s + parseRupiah(e.amount), 0),
    expenseCount: spent.length,
    bills: summarizeBills(bills),
    byCategory: [...cats.values()].sort((a, b) => b.billed - a.billed),
    unpaid: bills.filter((b) => b.status !== "Lunas").sort((a, b) => b.total - a.total),
  };
}

/** Change from `prev` to `cur` in percent (1 decimal), or null when there is nothing to compare with. */
export function percentChange(cur: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

/** Money in and out per month for the `count` months ending at `month`, oldest first. */
export function cashflow(
  month: string,
  count: number,
  data: { payments: LedgerRow[]; expenses: { date: string; amount: string | number }[] },
): { month: string; label: string; income: Rupiah; expenses: Rupiah }[] {
  return Array.from({ length: count }, (_, i) => shiftMonth(month, i - count + 1)).map((m) => ({
    month: m,
    label: monthLabel(m),
    income: data.payments.filter((p) => p.status === "Sukses" && inMonth(p.date, m)).reduce((s, p) => s + parseRupiah(p.base), 0),
    expenses: data.expenses.filter((e) => inMonth(e.date, m)).reduce((s, e) => s + parseRupiah(e.amount), 0),
  }));
}
