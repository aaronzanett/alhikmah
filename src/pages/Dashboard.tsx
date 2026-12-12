import { Link } from "react-router-dom";
import { StatCard } from "@/components/StatCard";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { billStatusCounts, formatRupiah, parseRupiah, summarizeBills } from "@/lib/finance";
import { FinanceReport } from "@/components/dashboard/FinanceReport";
import type { Permission } from "@/types/auth";
import { isOverdue, pendingWarnings, totalPoints } from "@/lib/pesantren";
import { fmtDateTime, today } from "@/lib/dates";
import { DataList } from "@/components/kit";
import { auditStore } from "@/lib/audit";
import { studentStore } from "@/data/studentStore";
import { billStore } from "@/data/financeData";
import { leaveStore } from "@/data/leaveData";
import { clinicCoverFor, clinicStore } from "@/data/clinicData";
import { thresholdStore, violationStore, warningLetterStore } from "@/data/disciplineData";
import { motion } from "framer-motion";
import {
  Users,
  Building2,
  Receipt,
  AlertCircle,
  UserPlus,
  FilePlus2,
  MinusCircle,
  ClipboardCheck,
  PenLine,
  DoorOpen,
  Megaphone,
  PiggyBank,
  UserSearch,
  type LucideIcon,
} from "lucide-react";
import { Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

/** Shortcuts to the tasks done most often; each shows only for roles allowed to do it. "?baru=1" opens the add form. */
const QUICK_ACTIONS: { label: string; hint: string; to: string; icon: LucideIcon; perm: Permission }[] = [
  { label: "Terima pendaftar", hint: "Pendaftar lulus seleksi", to: "/registrations", icon: UserPlus, perm: "registrations.manage" },
  { label: "Buat tagihan", hint: "Tagihan baru atau bulanan", to: "/bills?baru=1", icon: FilePlus2, perm: "bills.manage" },
  { label: "Catat pengeluaran", hint: "Belanja & operasional", to: "/expenses?baru=1", icon: MinusCircle, perm: "expenses.manage" },
  { label: "Setor tabungan", hint: "Tabungan santri", to: "/savings", icon: PiggyBank, perm: "savings.manage" },
  { label: "Cari santri", hint: "Data, wali, VA, tagihan", to: "/students", icon: UserSearch, perm: "students.view" },
  { label: "Input nilai", hint: "Nilai per mapel", to: "/grades", icon: PenLine, perm: "grades.manage" },
  { label: "Absensi", hint: "Kelas & asrama", to: "/attendance", icon: ClipboardCheck, perm: "attendance.manage" },
  { label: "Perizinan", hint: "Izin keluar santri", to: "/leave", icon: DoorOpen, perm: "leave.view" },
  { label: "Kirim pengumuman", hint: "Ke wali santri", to: "/notifications", icon: Megaphone, perm: "notifications.manage" },
];

const STATUS_COLORS = { Lunas: "hsl(152, 55%, 40%)", "Belum Bayar": "hsl(38, 92%, 50%)", Terlambat: "hsl(0, 72%, 51%)" } as const;
const tooltipStyle = { borderRadius: "8px", border: "1px solid hsl(40, 20%, 90%)", fontSize: "12px" };

const Dashboard = () => {
  const { scope, label, branch, isGlobal, branches } = useBranch();
  const { can } = usePermissions();
  const students = scope(useStore(studentStore), (s) => s.branch);
  const activeStudents = students.filter((s) => s.status === "Aktif");
  const activeBranches = branches.filter((b) => b.status === "Aktif").length;
  const bills = scope(useStore(billStore), (b) => b.branch);
  const billRows = bills.map((b) => ({ period: b.period, total: parseRupiah(b.total), status: b.status }));
  const billSummary = summarizeBills(billRows);
  const counts = billStatusCounts(billRows);
  const paymentStatus = (["Lunas", "Belum Bayar", "Terlambat"] as const).map((k) => ({ name: k, value: counts[k], color: STATUS_COLORS[k] }));
  const leaves = scope(useStore(leaveStore), (l) => l.branch);
  const visits = scope(useStore(clinicStore), (v) => v.branch);
  const violations = scope(useStore(violationStore), (v) => v.branch);
  const letters = useStore(warningLetterStore);
  const thresholds = useStore(thresholdStore);
  const now = new Date();
  const activity = useStore(auditStore).filter((e) => branch === "all" || e.branch === branch);
  const pendingSp = [...new Set(violations.map((v) => v.nis))].filter((nis) =>
    pendingWarnings(totalPoints(violations.filter((v) => v.nis === nis)), letters.filter((l) => l.nis === nis).map((l) => l.level), thresholds).length > 0,
  ).length;
  const attention = [
    { label: "Izin menunggu persetujuan", value: leaves.filter((l) => l.status === "Menunggu").length, to: "/leave", perm: "leave.view" as const },
    { label: "Santri terlambat kembali", value: leaves.filter((l) => isOverdue(l, now)).length, to: "/leave", perm: "leave.view" as const },
    { label: "Santri sakit (istirahat)", value: [...new Set(visits.map((v) => v.student))].filter((n) => clinicCoverFor(visits, n, today())).length, to: "/clinic", perm: "clinic.view" as const },
    { label: "Surat peringatan perlu terbit", value: pendingSp, to: "/discipline", perm: "discipline.view" as const },
  ];
  const canFinance = can("bills.view") && can("payments.view") && can("expenses.view");
  const actions = QUICK_ACTIONS.filter((a) => can(a.perm)).slice(0, 6);
  return (
    <>
      <div className="mb-4">
        <h1 className="text-lg font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Ringkasan data pesantren / Overview · <span className="font-medium text-foreground">{label}</span></p>
      </div>

      {actions.length > 0 && (
        <nav aria-label="Aksi cepat" className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {actions.map((a) => (
            <Link key={a.label} to={a.to} className="group flex min-h-14 items-center gap-2.5 rounded-xl border bg-card p-3 shadow-card transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><a.icon className="h-4 w-4" aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium group-hover:text-primary">{a.label}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{a.hint}</span>
              </span>
            </Link>
          ))}
        </nav>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Santri aktif" value={activeStudents.length} subtitle={label} icon={Users} variant="primary" />
        <StatCard title="Cabang" value={isGlobal && branch === "all" ? activeBranches : 1} subtitle={isGlobal && branch === "all" ? "Cabang aktif" : label} icon={Building2} />
        {can("bills.view") && <StatCard title="Total tagihan belum lunas" value={formatRupiah(billSummary.outstanding)} subtitle={`dari ${formatRupiah(billSummary.billed)} · ${billSummary.collectionRate}% terkumpul`} icon={Receipt} variant="accent" />}
        {can("bills.view") && <StatCard title="Tagihan terlambat" value={billSummary.overdueCount} subtitle="Lewat jatuh tempo, semua periode" icon={AlertCircle} variant="info" />}
      </div>

      {canFinance && <FinanceReport />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">

        {can("bills.view") && <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="bg-card border rounded-xl p-5 shadow-card">
          <h3 className="text-sm font-semibold">Status tagihan (semua periode)</h3>
          <p className="text-xs text-muted-foreground mb-4">Jumlah tagihan per status · {label}</p>
          {billSummary.count === 0 ? (
            <p className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">Belum ada tagihan.</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={paymentStatus.filter((p) => p.value > 0)} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" nameKey="name">
                  {paymentStatus.filter((p) => p.value > 0).map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v} tagihan`} />
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="space-y-2 mt-2">
            {paymentStatus.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
                  <span className="text-muted-foreground">{item.name}</span>
                </div>
                <span className="font-medium">{item.value}</span>
              </div>
            ))}
          </div>
        </motion.div>}
        <div className="bg-card border rounded-xl p-5 shadow-card lg:col-span-2">
          <h3 className="text-sm font-semibold mb-3">Perlu perhatian hari ini</h3>
          <ul className="space-y-2 text-sm">
            {attention.map((a) => (
              <li key={a.label} className="flex items-center justify-between">
                <span className="text-muted-foreground">{a.label}</span>
                {can(a.perm) ? <Link to={a.to} className={`font-semibold ${a.value ? "text-primary hover:underline" : "text-muted-foreground"}`}>{a.value}</Link> : <span className="font-semibold">{a.value}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-card border rounded-xl p-5 shadow-card">
        <h3 className="text-sm font-semibold mb-4">Aktivitas Terkini / Recent Activity</h3>
        <div className="space-y-3">
          <DataList
            bare
            rows={activity}
            rowKey={(a) => a.id}
            unit="aktivitas"
            className="space-y-3"
            filter={{
              search: (a) => `${a.summary} ${a.actor}`,
              searchPlaceholder: "Cari aktivitas / pengguna...",
              filters: [
                { key: "module", label: "Modul", get: (a) => a.module },
                { key: "actor", label: "Pengguna", get: (a) => a.actor },
              ],
              dateRange: { label: "Waktu", get: (a) => a.at },
            }}
            render={(a) => (
              <div className="flex items-start gap-3 text-sm">
                <div className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-foreground">{a.summary}</p>
                  <p className="text-xs text-muted-foreground">{fmtDateTime(a.at)} · {a.actor} · {a.module}</p>
                </div>
              </div>
            )}
          />
        </div>
      </motion.div>
    </>
  );
};

export default Dashboard;
