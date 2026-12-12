import { useMemo } from "react";
import { Coins, Landmark, ReceiptText, TrendingUp } from "lucide-react";
import { CrudPage } from "@/components/CrudPage";
import { Badge } from "@/components/ui/badge";
import { MiniStat } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { formatRupiah, parseRupiah, paymentBreakdown } from "@/lib/finance";
import { useStore } from "@/lib/store";
import { type PaymentRow } from "@/data/financeData";
import { paymentStore, useBranchOptions } from "@/data/schoolData";
import { GatewayPanel } from "@/components/payments/GatewayPanel";
import { PAYMENT_CHANNELS } from "@/lib/payments/channels";

const statusColor = (s: string) => {
  switch (s) {
    case "Sukses": return "default";
    case "Pending": return "secondary";
    case "Gagal": return "destructive";
    default: return "default";
  }
};


const Payments = () => {
  const { scope, branch } = useBranch();
  const payments = useStore(paymentStore);
  const branchOptions = useBranchOptions();
  const isDeveloper = usePermissions().can("developer.access");
  /** Service fee and charged total are derived from the base amount (lib/finance). */
  const rows: PaymentRow[] = useMemo(
    () =>
      payments.map((p) => {
        // Gateway payments store their own fee/total; older rows derive it from the base amount.
        const stored = p as typeof p & { fee?: number | string; amount?: number | string };
        const b = paymentBreakdown(parseRupiah(p.base));
        const fee = stored.fee !== undefined ? parseRupiah(stored.fee) : b.fee;
        const amount = stored.amount !== undefined ? parseRupiah(stored.amount) : b.totalCharged;
        return { ...p, base: parseRupiah(p.base), fee, amount, status: p.status as PaymentRow["status"] };
      }),
    [payments],
  );
  const scoped = useMemo(() => scope(rows, (r) => r.branch).filter((r) => r.status === "Sukses"), [scope, rows]);
  const base = scoped.reduce((s, r) => s + parseRupiah(r.base), 0);
  const fees = scoped.reduce((s, r) => s + parseRupiah(r.fee), 0);

  return (
    <CrudPage<PaymentRow>
      key={branch}
      title="Pembayaran / Payments"
      subtitle={isDeveloper ? "Transaksi payment gateway — dana pokok ke pondok, biaya layanan (micro-fee) ke platform" : "Transaksi payment gateway yang diterima pondok"}
      idKey="id"
      branchKey="branch"
      searchPlaceholder="Cari pembayaran... / Search payments..."
      searchKeys={["student", "orderId", "method"]}
      addLabel="Tambah Pembayaran"
      initialData={rows}
      dateKey="date"
      readOnly
      headerExtra={
        <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MiniStat icon={ReceiptText} label="Transaksi sukses" value={scoped.length} />
          <MiniStat icon={Landmark} label="Diterima pondok" value={formatRupiah(base)} tone="success" />
          {/* Platform revenue belongs to the Developer menu; other roles see what the pondok received. */}
          {isDeveloper ? (
            <>
              <MiniStat icon={Coins} label="Pendapatan micro-fee" value={formatRupiah(fees)} tone="info" />
              <MiniStat icon={TrendingUp} label="Rata-rata fee" value={formatRupiah(scoped.length ? Math.round(fees / scoped.length) : 0)} tone="primary" />
            </>
          ) : (
            <MiniStat icon={TrendingUp} label="Rata-rata transaksi" value={formatRupiah(scoped.length ? Math.round(base / scoped.length) : 0)} tone="primary" />
          )}
        </div>
        <GatewayPanel />
        </>
      }
      filters={[
        { key: "branch", label: "Cabang", options: branchOptions },
        { key: "method", label: "Metode", options: PAYMENT_CHANNELS.map((c) => ({ value: c.short, label: c.short })) },
        { key: "status", label: "Status", options: ["Sukses", "Pending", "Gagal"].map((v) => ({ value: v, label: v })) },
      ]}
      columns={[
        { key: "orderId", label: "Order ID", className: "font-mono text-xs" },
        { key: "student", label: "Santri / Student", className: "font-medium" },
        { key: "base", label: "Pokok", render: (val) => formatRupiah(parseRupiah(val)) },
        ...(isDeveloper ? [{ key: "fee" as const, label: "Micro-Fee", render: (val: unknown) => <span className="text-muted-foreground">+{formatRupiah(parseRupiah(val as string))}</span> }] : []),
        { key: "amount", label: "Dibayar wali", render: (val) => <span className="font-semibold">{formatRupiah(parseRupiah(val))}</span> },
        { key: "method", label: "Metode" },
        { key: "date", label: "Tanggal" },
        { key: "status", label: "Status", render: (val) => <Badge variant={statusColor(val)} className="text-[10px]">{val}</Badge> },
      ]}
      formFields={[]}
    />
  );
};

export default Payments;
