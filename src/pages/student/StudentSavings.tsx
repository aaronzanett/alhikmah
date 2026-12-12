import { motion } from "framer-motion";
import { PiggyBank, TrendingUp, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { DataList } from "@/components/kit";
import { usePortalSavings } from "@/hooks/use-portal-data";
import { useChild } from "@/hooks/use-child";
import { formatRupiah } from "@/lib/finance";



const StudentSavings = () => {
  const { records, balance, deposits, withdrawals, monthDeposits, monthWithdrawals } = usePortalSavings();
  const { child } = useChild();
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground">Tabungan Saya</h2>

      {/* Balance Card */}
      <div className="rounded-2xl gradient-primary p-6 text-primary-foreground">
        <div className="flex items-center gap-2 mb-2">
          <PiggyBank className="h-5 w-5 text-primary-foreground/70" />
          <p className="text-primary-foreground/70 text-sm">Saldo Tabungan</p>
        </div>
        <p className="text-3xl font-extrabold mb-1">{formatRupiah(balance)}</p>
        <p className="text-primary-foreground/60 text-xs">{child?.name ?? "-"} · NIS {child?.nis ?? "-"}</p>

        <div className="grid grid-cols-2 gap-4 mt-6">
          <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm">
            <div className="flex items-center gap-1.5 mb-1">
              <ArrowUpRight className="h-3.5 w-3.5 text-green-300" />
              <p className="text-[11px] text-primary-foreground/70">Total Setoran</p>
            </div>
            <p className="font-bold text-sm">{formatRupiah(deposits)}</p>
          </div>
          <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm">
            <div className="flex items-center gap-1.5 mb-1">
              <ArrowDownRight className="h-3.5 w-3.5 text-red-300" />
              <p className="text-[11px] text-primary-foreground/70">Total Penarikan</p>
            </div>
            <p className="font-bold text-sm">{formatRupiah(withdrawals)}</p>
          </div>
        </div>
      </div>

      {/* Monthly Stats */}
      <div className="bg-card border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Aktivitas Bulan Ini</h3>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Setoran</p>
            <p className="text-lg font-bold text-green-600">{formatRupiah(monthDeposits)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-0.5">Penarikan</p>
            <p className="text-lg font-bold text-red-500">{formatRupiah(monthWithdrawals)}</p>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b">
          <h3 className="text-sm font-semibold text-foreground">Riwayat Transaksi</h3>
        </div>
        <DataList
          rows={records}
          unit="transaksi"
          filter={{
            search: (r) => r.description,
            searchPlaceholder: "Cari keterangan...",
            filters: [
              { key: "type", label: "Jenis", get: (r) => (r.type === "deposit" ? "Setoran" : "Penarikan") },
              { key: "month", label: "Bulan", get: (r) => r.date.split(" ").slice(1).join(" ") },
            ],
          }}
          render={(record) => (
            <div className="flex items-center px-5 py-3.5 gap-4">
              <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                record.type === "deposit" ? "bg-green-100" : "bg-red-100"
              }`}>
                {record.type === "deposit" ? (
                  <ArrowUpRight className="h-4 w-4 text-green-600" />
                ) : (
                  <ArrowDownRight className="h-4 w-4 text-red-500" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{record.description}</p>
                <p className="text-[10px] text-muted-foreground">{record.date}</p>
              </div>
              <div className="text-right">
                <p className={`text-sm font-semibold ${record.type === "deposit" ? "text-green-600" : "text-red-500"}`}>
                  {record.type === "deposit" ? "+" : "-"}{record.amount}
                </p>
                <p className="text-[10px] text-muted-foreground">Saldo: {record.balance}</p>
              </div>
            </div>
          )}
        />
      </div>
    </motion.div>
  );
};

export default StudentSavings;
