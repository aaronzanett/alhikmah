import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus, Receipt, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBranch } from "@/contexts/BranchContext";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { today } from "@/lib/dates";
import { cashflow, formatRupiah, monthLabel, monthReport, parseRupiah, percentChange, shiftMonth } from "@/lib/finance";
import { billStore } from "@/data/financeData";
import { expenseStore, paymentStore } from "@/data/schoolData";

const tooltipStyle = { borderRadius: "8px", border: "1px solid hsl(40, 20%, 90%)", fontSize: "12px" };
const compactRupiah = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : v >= 1000 ? `${Math.round(v / 1000)} rb` : String(v));

/** "▲ 12,5% dari Feb 2026", coloured by whether the change is good for this figure. */
function Delta({ cur, prev, prevLabel, goodWhenUp = true }: { cur: number; prev: number; prevLabel: string; goodWhenUp?: boolean }) {
  const pct = percentChange(cur, prev);
  if (pct === null) return <span className="text-[11px] text-muted-foreground">{prev === 0 && cur === 0 ? "Belum ada data" : `Tidak ada data ${prevLabel}`}</span>;
  const up = pct > 0;
  const good = pct === 0 ? null : up === goodWhenUp;
  const Icon = pct === 0 ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-medium", good === null ? "text-muted-foreground" : good ? "text-success" : "text-destructive")}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {Math.abs(pct).toLocaleString("id-ID")}% <span className="font-normal text-muted-foreground">dari {prevLabel}</span>
    </span>
  );
}

function Metric({ label, value, icon: Icon, children, tone = "default" }: { label: string; value: string; icon: typeof Wallet; children?: React.ReactNode; tone?: "default" | "good" | "bad" }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-background p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}</p>
      <p className={cn("truncate text-xl font-bold tracking-tight", tone === "good" && "text-success", tone === "bad" && "text-destructive")}>{value}</p>
      {children}
    </div>
  );
}

/**
 * Money for one month at a glance: what came in (Payments ledger), what went out (Expenses), and how much of that
 * month's bills is paid. Starts on the current month; any month with data can be picked.
 */
export function FinanceReport() {
  const { scope, label: branchLabel } = useBranch();
  const payments = scope(useStore(paymentStore), (p) => p.branch);
  const expenses = scope(useStore(expenseStore), (e) => e.branch);
  const bills = scope(useStore(billStore), (b) => b.branch);
  const thisMonth = today().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);

  // The current month plus every month that has payments, expenses or bills, newest first.
  const months = useMemo(() => {
    const set = new Set<string>([thisMonth]);
    payments.forEach((p) => /^\d{4}-\d{2}/.test(String(p.date)) && set.add(String(p.date).slice(0, 7)));
    expenses.forEach((e) => /^\d{4}-\d{2}/.test(String(e.date)) && set.add(String(e.date).slice(0, 7)));
    bills.forEach((b) => /^\d{4}-\d{2}$/.test(b.period) && set.add(b.period));
    return [...set].sort().reverse();
  }, [payments, expenses, bills, thisMonth]);

  const data = useMemo(
    () => ({
      payments: payments.map((p) => ({ date: String(p.date), status: String(p.status), base: p.base, fee: (p as { fee?: string }).fee })),
      expenses: expenses.map((e) => ({ date: String(e.date), amount: e.amount })),
      bills: bills.map((b) => ({ id: b.id, period: b.period, total: parseRupiah(b.total), status: b.status, category: b.category, student: b.student, nis: b.nis, dueDate: b.dueDate })),
    }),
    [payments, expenses, bills],
  );
  const prevMonth = shiftMonth(month, -1);
  const r = useMemo(() => monthReport(month, data), [month, data]);
  const p = useMemo(() => monthReport(prevMonth, data), [prevMonth, data]);
  const flow = useMemo(() => cashflow(month, 6, data), [month, data]);
  const net = r.income - r.expenses;
  const prevLabel = monthLabel(prevMonth);
  const empty = !r.incomeCount && !r.expenseCount && !r.bills.count;
  const latestWithData = months.find((m) => m !== thisMonth);

  return (
    <section aria-labelledby="fin-title" className="mb-6 rounded-xl border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="fin-title" className="text-sm font-semibold">Laporan keuangan bulanan</h2>
          <p className="text-xs text-muted-foreground">Pemasukan dari pembayaran sukses (tanpa biaya layanan), pengeluaran, dan tagihan periode ini · {branchLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {month !== thisMonth && (
            <button type="button" onClick={() => setMonth(thisMonth)} className="h-9 rounded-md px-2.5 text-xs font-medium text-primary hover:bg-primary/10">Bulan ini</button>
          )}
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="h-9 w-[170px] text-xs" aria-label="Pilih bulan laporan"><SelectValue /></SelectTrigger>
            <SelectContent>
              {months.map((m) => <SelectItem key={m} value={m}>{monthLabel(m)}{m === thisMonth ? " (bulan ini)" : ""}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {empty && (
        <p className="mt-4 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
          Belum ada pembayaran, pengeluaran atau tagihan pada {r.label}.
          {latestWithData && <> <button type="button" className="font-medium text-primary hover:underline" onClick={() => setMonth(latestWithData)}>Lihat {monthLabel(latestWithData)}</button>, bulan terakhir yang ada datanya.</>}
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label={`Pemasukan ${r.label}`} value={formatRupiah(r.income)} icon={TrendingUp}>
          <span className="text-[11px] text-muted-foreground">{r.incomeCount} pembayaran sukses</span>
          <Delta cur={r.income} prev={p.income} prevLabel={prevLabel} />
        </Metric>
        <Metric label={`Tagihan periode ${r.label}`} value={`${r.bills.collectionRate.toLocaleString("id-ID")}% lunas`} icon={Receipt}>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={r.bills.collectionRate} aria-valuemin={0} aria-valuemax={100} aria-label="Persentase tagihan lunas">
            <div className="h-full rounded-full bg-success" style={{ width: `${Math.min(100, r.bills.collectionRate)}%` }} />
          </div>
          <span className="text-[11px] text-muted-foreground">{formatRupiah(r.bills.collected)} dari {formatRupiah(r.bills.billed)} · {r.bills.count} tagihan</span>
        </Metric>
        <Metric label={`Pengeluaran ${r.label}`} value={formatRupiah(r.expenses)} icon={TrendingDown}>
          <span className="text-[11px] text-muted-foreground">{r.expenseCount} transaksi</span>
          <Delta cur={r.expenses} prev={p.expenses} prevLabel={prevLabel} goodWhenUp={false} />
        </Metric>
        <Metric label="Selisih (masuk − keluar)" value={formatRupiah(net)} icon={Wallet} tone={net > 0 ? "good" : net < 0 ? "bad" : "default"}>
          <span className="text-[11px] text-muted-foreground">Belum lunas: <span className="font-semibold text-foreground">{formatRupiah(r.bills.outstanding)}</span>{r.bills.overdueCount ? ` · ${r.bills.overdueCount} terlambat` : ""}</span>
        </Metric>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h3 className="text-xs font-semibold">Arus kas 6 bulan</h3>
          <p className="mb-2 text-[11px] text-muted-foreground">{flow[0].label} – {flow[flow.length - 1].label}</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={flow}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(40, 20%, 90%)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="hsl(150, 10%, 45%)" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(150, 10%, 45%)" tickFormatter={compactRupiah} width={52} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatRupiah(v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="income" name="Pemasukan" fill="hsl(152, 45%, 32%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Pengeluaran" fill="hsl(25, 80%, 55%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div>
            <h3 className="mb-2 text-xs font-semibold">Tagihan {r.label} per kategori</h3>
            {r.byCategory.length === 0 ? (
              <p className="text-xs text-muted-foreground">Tidak ada tagihan untuk periode ini.</p>
            ) : (
              <table className="w-full text-xs">
                <thead><tr className="text-left text-muted-foreground"><th className="pb-1 font-medium">Kategori</th><th className="pb-1 text-right font-medium">Lunas</th><th className="pb-1 text-right font-medium">Belum</th></tr></thead>
                <tbody>
                  {r.byCategory.map((c) => (
                    <tr key={c.category} className="border-t">
                      <td className="py-1.5">{c.category} <span className="text-muted-foreground">({c.count})</span></td>
                      <td className="py-1.5 text-right">{formatRupiah(c.collected)}</td>
                      <td className={cn("py-1.5 text-right", c.outstanding > 0 && "font-semibold text-destructive")}>{formatRupiah(c.outstanding)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-xs font-semibold">Belum lunas terbesar</h3>
            {r.unpaid.length === 0 ? (
              <p className="text-xs text-muted-foreground">{r.bills.count ? "Semua tagihan periode ini sudah lunas." : "-"}</p>
            ) : (
              <ul className="space-y-1">
                {r.unpaid.slice(0, 4).map((b) => (
                  <li key={b.id}>
                    <Link to={`/bills?detail=${encodeURIComponent(String(b.id))}`} className="flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-muted">
                      <span className="min-w-0 truncate">{b.student} <span className="text-muted-foreground">· {b.category}{b.status === "Terlambat" ? " · terlambat" : ""}</span></span>
                      <span className="shrink-0 font-semibold">{formatRupiah(b.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/bills" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">Kelola tagihan <ArrowRight className="h-3 w-3" aria-hidden="true" /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
