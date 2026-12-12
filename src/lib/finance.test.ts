import { describe, expect, it } from "vitest";
import {
  applySavingsTx, billsByPeriod, billStatus, billStatusCounts, ledgerByMonth, monthLabel, calculateBill, calculateHonorarium, calculateServiceFee, checkSpend,
  cashflow, computeBalance, generateMonthlyBills, monthReport, percentChange, shiftMonth, parseRupiah, paymentBreakdown, runningBalances, summarizeBills,
  type ReportBill, type SavingsTx,
} from "./finance";

describe("calculateBill", () => {
  it("returns the full amount without a discount", () => {
    expect(calculateBill(600_000)).toEqual({ amount: 600_000, discount: 0, total: 600_000 });
  });

  it("applies a nominal discount", () => {
    expect(calculateBill(600_000, { type: "nominal", value: 50_000 }).total).toBe(550_000);
  });

  it("applies a percent discount with rupiah rounding", () => {
    expect(calculateBill(750_000, { type: "percent", value: 10 })).toEqual({ amount: 750_000, discount: 75_000, total: 675_000 });
    expect(calculateBill(333_333, { type: "percent", value: 50 }).discount).toBe(166_667);
  });

  it("never discounts below zero", () => {
    expect(calculateBill(100_000, { type: "nominal", value: 250_000 })).toEqual({ amount: 100_000, discount: 100_000, total: 0 });
  });

  it("rejects invalid input", () => {
    expect(() => calculateBill(-1)).toThrow();
    expect(() => calculateBill(1000.5)).toThrow();
    expect(() => calculateBill(1000, { type: "percent", value: 120 })).toThrow();
  });
});

describe("billStatus", () => {
  it("is Lunas once paid, regardless of due date", () => {
    expect(billStatus({ dueDate: "2026-01-10", paidAt: "2026-02-01" }, "2026-03-01")).toBe("Lunas");
  });
  it("is not late on the due date itself", () => {
    expect(billStatus({ dueDate: "2026-03-10" }, "2026-03-10")).toBe("Belum Bayar");
  });
  it("is Terlambat the day after the due date", () => {
    expect(billStatus({ dueDate: "2026-03-10" }, "2026-03-11")).toBe("Terlambat");
  });
});

describe("generateMonthlyBills", () => {
  const students = [
    { nis: "1", name: "Ahmad", branch: "Pusat", status: "Aktif" },
    { nis: "2", name: "Siti", branch: "Cabang 1", status: "Aktif" },
    { nis: "3", name: "Umar", branch: "Pusat", status: "Cuti" },
    { nis: "4", name: "Ibrahim", branch: "Pusat", status: "Alumni" },
  ];

  it("uses a per-student amount (program SPP) when given, else the default", () => {
    const bills = generateMonthlyBills(students, { category: "SPP", period: "2026-04", amount: 600_000, dueDay: 10, amounts: { "2": 1_750_000 } });
    expect(bills.map((b) => [b.nis, b.total])).toEqual([["1", 600_000], ["2", 1_750_000]]);
  });

  it("bills only active students with discounts applied", () => {
    const bills = generateMonthlyBills(students, {
      category: "SPP", period: "2026-04", amount: 600_000, dueDay: 10,
      discounts: { "2": { type: "percent", value: 25 } },
    });
    expect(bills.map((b) => b.nis)).toEqual(["1", "2"]);
    expect(bills[0]).toMatchObject({ total: 600_000, dueDate: "2026-04-10", status: "Belum Bayar", branch: "Pusat" });
    expect(bills[1]).toMatchObject({ discount: 150_000, total: 450_000, branch: "Cabang 1" });
  });

  it("is idempotent — skips students already billed for the period", () => {
    const bills = generateMonthlyBills(students, {
      category: "SPP", period: "2026-04", amount: 600_000, dueDay: 10,
      existing: [{ nis: "1", category: "SPP", period: "2026-04" }],
    });
    expect(bills.map((b) => b.nis)).toEqual(["2"]);
  });

  it("clamps the due day to the end of short months", () => {
    const [bill] = generateMonthlyBills(students.slice(0, 1), { category: "SPP", period: "2026-02", amount: 1, dueDay: 31 });
    expect(bill.dueDate).toBe("2026-02-28");
    const [leap] = generateMonthlyBills(students.slice(0, 1), { category: "SPP", period: "2028-02", amount: 1, dueDay: 31 });
    expect(leap.dueDate).toBe("2028-02-29");
  });

  it("produces unique ids per student/category/period", () => {
    const a = generateMonthlyBills(students, { category: "SPP", period: "2026-04", amount: 1, dueDay: 1 });
    const b = generateMonthlyBills(students, { category: "Uang Makan", period: "2026-04", amount: 1, dueDay: 1 });
    const ids = [...a, ...b].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("rejects a malformed period", () => {
    expect(() => generateMonthlyBills(students, { category: "SPP", period: "2026-13", amount: 1, dueDay: 1 })).toThrow();
  });
});

describe("summarizeBills", () => {
  it("computes billed, collected, outstanding and collection rate", () => {
    const s = summarizeBills([
      { total: 600_000, status: "Lunas" },
      { total: 550_000, status: "Belum Bayar" },
      { total: 300_000, status: "Terlambat" },
    ]);
    expect(s).toEqual({ count: 3, billed: 1_450_000, collected: 600_000, outstanding: 850_000, overdueCount: 1, collectionRate: 41.4 });
  });
  it("handles an empty list", () => {
    expect(summarizeBills([]).collectionRate).toBe(0);
  });
});

describe("service fee (micro-fee)", () => {
  it("stays within Rp 500–900 for typical tuition amounts", () => {
    expect(calculateServiceFee(150_000)).toBe(575);
    expect(calculateServiceFee(600_000)).toBe(800);
    expect(calculateServiceFee(5_000_000)).toBe(900);
    for (const base of [10_000, 300_500, 750_000, 2_000_000]) {
      const fee = calculateServiceFee(base);
      expect(fee).toBeGreaterThanOrEqual(500);
      expect(fee).toBeLessThanOrEqual(900);
    }
  });

  it("charges nothing for a zero amount", () => {
    expect(calculateServiceFee(0)).toBe(0);
  });

  it("splits revenue: institution gets the base, platform gets the fee", () => {
    expect(paymentBreakdown(600_000)).toEqual({
      base: 600_000, fee: 800, totalCharged: 600_800, institutionReceives: 600_000, platformRevenue: 800,
    });
  });

  it("supports a pure flat fee config", () => {
    expect(calculateServiceFee(600_000, { flat: 500, percent: 0, min: 500, max: 500 })).toBe(500);
  });

  it("rejects an inverted min/max config", () => {
    expect(() => calculateServiceFee(1000, { flat: 0, percent: 0, min: 900, max: 500 })).toThrow();
  });
});

describe("savings", () => {
  const txs: SavingsTx[] = [
    { id: "T1", date: "2026-03-01", type: "deposit", amount: 300_000 },
    { id: "T2", date: "2026-03-05", type: "withdraw", amount: 50_000 },
    { id: "T3", date: "2026-03-10", type: "deposit", amount: 200_000 },
  ];

  it("computes the balance", () => {
    expect(computeBalance(txs)).toBe(450_000);
    expect(computeBalance([])).toBe(0);
  });

  it("computes running balances chronologically regardless of input order", () => {
    const rb = runningBalances([...txs].reverse());
    expect(rb.map((r) => [r.tx.id, r.balance])).toEqual([["T1", 300_000], ["T2", 250_000], ["T3", 450_000]]);
  });

  it("applies deposits and withdrawals", () => {
    expect(applySavingsTx(100_000, { type: "deposit", amount: 25_000 })).toBe(125_000);
    expect(applySavingsTx(100_000, { type: "withdraw", amount: 100_000 })).toBe(0);
  });

  it("blocks overdrafts and non-positive amounts", () => {
    expect(() => applySavingsTx(100_000, { type: "withdraw", amount: 100_001 })).toThrow("Saldo tidak mencukupi");
    expect(() => applySavingsTx(100_000, { type: "deposit", amount: 0 })).toThrow();
    expect(() => applySavingsTx(100_000, { type: "deposit", amount: -5 })).toThrow();
  });
});

describe("pocket money spend check", () => {
  const acct = { balance: 50_000, dailyLimit: 30_000, perTransactionLimit: 20_000, status: "Aktif" as const };

  it("approves a purchase within all limits", () => {
    expect(checkSpend(acct, 15_000, 10_000)).toEqual({ ok: true, remainingToday: 5_000 });
  });
  it("rejects over the per-transaction limit", () => {
    expect(checkSpend(acct, 25_000, 0)).toMatchObject({ ok: false, reason: "Melebihi batas per transaksi" });
  });
  it("rejects over the daily limit", () => {
    expect(checkSpend(acct, 15_000, 20_000)).toMatchObject({ ok: false, reason: "Melebihi batas harian", remainingToday: 10_000 });
  });
  it("rejects when balance is insufficient", () => {
    expect(checkSpend({ ...acct, balance: 5_000 }, 10_000, 0)).toMatchObject({ ok: false, reason: "Saldo tidak mencukupi" });
  });
  it("rejects blocked cards", () => {
    expect(checkSpend({ ...acct, status: "Diblokir" }, 1_000, 0)).toMatchObject({ ok: false, reason: "Kartu diblokir" });
  });
});

describe("honorarium", () => {
  it("sums teaching, allowances and deductions", () => {
    expect(calculateHonorarium({
      sessionsTaught: 64, ratePerSession: 35_000, fixedAllowance: 500_000, extraAllowance: 250_000, unexcusedAbsences: 2,
    })).toEqual({ teaching: 2_240_000, allowances: 750_000, deductions: 70_000, net: 2_920_000 });
  });
  it("never goes negative", () => {
    expect(calculateHonorarium({ sessionsTaught: 0, ratePerSession: 50_000, fixedAllowance: 0, otherDeductions: 100_000 }).net).toBe(0);
  });
});

describe("parseRupiah", () => {
  it("parses formatted and raw strings", () => {
    expect(parseRupiah("Rp 750.000")).toBe(750_000);
    expect(parseRupiah("600000")).toBe(600_000);
    expect(parseRupiah(undefined)).toBe(0);
    expect(parseRupiah("abc")).toBe(0);
  });
});

describe("dashboard aggregates", () => {
  const bills = [
    { period: "2026-03", total: 500000, status: "Lunas" as const },
    { period: "2026-03", total: 300000, status: "Terlambat" as const },
    { period: "2026-01", total: 200000, status: "Belum Bayar" as const },
    { period: "2026-04", total: 100000, status: "Lunas" as const },
    { period: "bad", total: 999, status: "Lunas" as const },
  ];

  it("groups bills per period, oldest first, keeping the latest periods", () => {
    expect(billsByPeriod(bills)).toEqual([
      { period: "2026-01", label: "Jan 2026", paid: 0, unpaid: 200000, paidCount: 0, unpaidCount: 1 },
      { period: "2026-03", label: "Mar 2026", paid: 500000, unpaid: 300000, paidCount: 1, unpaidCount: 1 },
      { period: "2026-04", label: "Apr 2026", paid: 100000, unpaid: 0, paidCount: 1, unpaidCount: 0 },
    ]);
    expect(billsByPeriod(bills, 2).map((r) => r.period)).toEqual(["2026-03", "2026-04"]);
  });

  it("counts bills per status", () => {
    expect(billStatusCounts(bills)).toEqual({ Lunas: 3, "Belum Bayar": 1, Terlambat: 1 });
  });

  it("totals only successful payments per month, fee included", () => {
    const rows = [
      { date: "2026-03-08", status: "Sukses", base: "150000" },
      { date: "2026-03-09", status: "Sukses", base: "300000", fee: "700", amount: "300700" },
      { date: "2026-03-10", status: "Gagal", base: "999999" },
      { date: "2026-04-01", status: "Sukses", base: "100000", fee: "600" },
    ];
    expect(ledgerByMonth(rows)).toEqual([
      { month: "2026-04", label: "Apr 2026", received: 100600, fee: 600, count: 1 },
      { month: "2026-03", label: "Mar 2026", received: 450700, fee: 700, count: 2 },
    ]);
    expect(monthLabel("2026-12")).toBe("Des 2026");
  });
});

describe("monthly report", () => {
  const payments = [
    { date: "2026-03-02", status: "Sukses", base: 500000, fee: 900 },
    { date: "2026-03-20", status: "Sukses", base: "250.000" },
    { date: "2026-03-21", status: "Pending", base: 999 },
    { date: "2026-02-10", status: "Sukses", base: 400000 },
  ];
  const expenses = [{ date: "2026-03-05", amount: 100000 }, { date: "2026-04-01", amount: 50 }];
  const bills: ReportBill[] = [
    { period: "2026-03", total: 600000, status: "Lunas", category: "SPP" },
    { period: "2026-03", total: 700000, status: "Terlambat", category: "SPP", student: "B" },
    { period: "2026-03", total: 100000, status: "Belum Bayar", category: "Buku", student: "A" },
    { period: "2026-02", total: 600000, status: "Belum Bayar", category: "SPP" },
  ];

  it("totals money in and out and the month's bills", () => {
    const r = monthReport("2026-03", { payments, expenses, bills });
    expect(r).toMatchObject({ label: "Mar 2026", income: 750000, incomeCount: 2, expenses: 100000, expenseCount: 1 });
    expect(r.bills).toMatchObject({ count: 3, billed: 1400000, collected: 600000, outstanding: 800000, overdueCount: 1 });
    expect(r.byCategory[0]).toMatchObject({ category: "SPP", billed: 1300000, collected: 600000, outstanding: 700000, count: 2 });
    expect(r.unpaid.map((b) => b.student)).toEqual(["B", "A"]);
  });

  it("compares months and builds a cash-flow series across a year end", () => {
    expect(shiftMonth("2026-01", -2)).toBe("2025-11");
    expect(percentChange(750000, 400000)).toBe(87.5);
    expect(percentChange(5, 0)).toBeNull();
    const flow = cashflow("2026-04", 3, { payments, expenses });
    expect(flow.map((f) => [f.month, f.income, f.expenses])).toEqual([["2026-02", 400000, 0], ["2026-03", 750000, 100000], ["2026-04", 0, 50]]);
  });
});
