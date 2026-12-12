import { motion } from "framer-motion";
import { VirtualAccountCard } from "@/components/payments/VirtualAccountCard";
import { useChild } from "@/hooks/use-child";
import { CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { DataList } from "@/components/kit";
import { usePortalBills } from "@/hooks/use-portal-data";

type BillStatus = "paid" | "unpaid" | "overdue";



const statusConfig: Record<BillStatus, { icon: React.ElementType; label: string; bg: string; color: string }> = {
  paid: { icon: CheckCircle2, label: "Lunas", bg: "bg-green-100 text-green-700", color: "text-green-600" },
  unpaid: { icon: AlertCircle, label: "Belum Bayar", bg: "bg-amber-100 text-amber-700", color: "text-amber-600" },
  overdue: { icon: Clock, label: "Terlambat", bg: "bg-red-100 text-red-700", color: "text-red-600" },
};

const StudentBills = () => {
  const bills = usePortalBills();
  const child = useChild();
  const totalUnpaid = bills.filter(b => b.status !== "paid").length;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground">Tagihan Saya</h2>
      <VirtualAccountCard nis={child.nis} />

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total Tagihan", value: bills.length, color: "text-foreground" },
          { label: "Belum Lunas", value: totalUnpaid, color: "text-amber-600" },
          { label: "Sudah Lunas", value: bills.filter(b => b.status === "paid").length, color: "text-green-600" },
        ].map((s) => (
          <div key={s.label} className="bg-card border rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Unpaid Notice */}
      {totalUnpaid > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-amber-800">Tagihan Belum Lunas</h3>
          </div>
          <div className="space-y-3">
            {bills.filter(b => b.status !== "paid").map((bill) => {
              const cfg = statusConfig[bill.status];
              return (
                <div key={bill.id} className="flex items-center justify-between bg-white rounded-lg p-3 border border-amber-100">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{bill.name}</p>
                    <p className="text-[10px] text-muted-foreground">Jatuh tempo: {bill.due}</p>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full mt-1 inline-block ${cfg.bg}`}>
                      {cfg.label}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-foreground ml-4">{bill.amount}</p>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-amber-700 mt-3">
            Hubungi wali santri atau bagian keuangan untuk proses pembayaran.
          </p>
        </div>
      )}

      {/* All Bills */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b">
          <h3 className="text-sm font-semibold text-foreground">Riwayat Tagihan</h3>
        </div>
        <DataList
          rows={bills}
          unit="tagihan"
          filter={{
            search: (b) => `${b.name} ${b.category}`,
            searchPlaceholder: "Cari tagihan...",
            filters: [
              { key: "status", label: "Status", get: (b) => statusConfig[b.status].label },
              { key: "category", label: "Kategori", get: (b) => b.category },
              { key: "month", label: "Bulan jatuh tempo", get: (b) => b.due.split(" ").slice(1).join(" ") },
            ],
          }}
          render={(bill) => {
            const cfg = statusConfig[bill.status];
            const Icon = cfg.icon;
            return (
              <div key={bill.id} className="flex items-center px-5 py-3.5 gap-4">
                <Icon className={`h-4 w-4 shrink-0 ${cfg.color}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{bill.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {bill.status === "paid" ? (bill.paidAt ? `Dibayar: ${bill.paidAt}` : "Lunas") : `Jatuh tempo: ${bill.due}`}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-foreground">{bill.amount}</p>
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${cfg.bg}`}>
                    {cfg.label}
                  </span>
                </div>
              </div>
            );
          }}
        />
      </div>
    </motion.div>
  );
};

export default StudentBills;
