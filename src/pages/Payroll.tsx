import { useMemo, useState } from "react";
import { Banknote, CheckCircle2, FileText, Printer, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DataTable, MiniStat, PageShell, Pill, Section, type Tone } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { useLogo } from "@/contexts/LogoContext";
import { newId, useStore } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { calculateHonorarium, formatRupiah, type HonorariumResult } from "@/lib/finance";
import { fmtDate } from "@/lib/dates";
import { assignmentStore, payrollStore, teacherAttendanceStore, teacherStore, type PayrollRun, type Teacher } from "@/data/teacherData";

const statusTone: Record<PayrollRun["status"], Tone> = { Draf: "muted", Disetujui: "info", Dibayar: "success" };
/** Teaching weeks counted per month for honorarium. */
const WEEKS_PER_MONTH = 4;

interface Row {
  teacher: Teacher;
  sessions: number;
  alpha: number;
  result: HonorariumResult;
  run?: PayrollRun;
}

const Payroll = () => {
  const { scope } = useBranch();
  const { can } = usePermissions();
  const { institutionName } = useLogo();
  const audit = useAudit();
  const canManage = can("payroll.manage");
  const teachers = scope(useStore(teacherStore), (t) => t.branch).filter((t) => t.status === "Aktif");
  const assignments = useStore(assignmentStore);
  const attendance = useStore(teacherAttendanceStore);
  const runs = useStore(payrollStore);
  const [period, setPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [slip, setSlip] = useState<Row | null>(null);

  const rows: Row[] = useMemo(() => teachers.map((t) => {
    const weekly = assignments.filter((a) => a.teacherId === t.id).reduce((s, a) => s + a.sessionsPerWeek, 0);
    const alpha = attendance.filter((a) => a.teacherId === t.id && a.date.startsWith(period) && a.status === "Alpha").length;
    const sessions = weekly * WEEKS_PER_MONTH;
    const result = calculateHonorarium({
      sessionsTaught: sessions, ratePerSession: Number(t.ratePerSession), fixedAllowance: Number(t.fixedAllowance),
      extraAllowance: Number(t.extraAllowance), unexcusedAbsences: alpha,
    });
    return { teacher: t, sessions, alpha, result, run: runs.find((r) => r.teacherId === t.id && r.period === period) };
  }), [teachers, assignments, attendance, runs, period]);

  const total = rows.reduce((s, r) => s + r.result.net, 0);
  const paid = rows.filter((r) => r.run?.status === "Dibayar").reduce((s, r) => s + r.result.net, 0);

  const setStatus = (r: Row, status: PayrollRun["status"]) => {
    const existing = r.run;
    payrollStore.set((prev) => existing
      ? prev.map((x) => (x.id === existing.id ? { ...x, status, paidAt: status === "Dibayar" ? new Date().toISOString() : x.paidAt } : x))
      : [...prev, { id: newId("HNR"), period, teacherId: r.teacher.id, status, paidAt: status === "Dibayar" ? new Date().toISOString() : undefined }]);
    audit({
      module: "Honorarium", action: status === "Disetujui" ? "approve" : "update", recordId: `${r.teacher.id}-${period}`,
      summary: `Honor ${r.teacher.name} ${period} → ${status} (${formatRupiah(r.result.net)})`,
      before: { status: existing?.status ?? "Draf" }, after: { status, net: r.result.net }, branch: r.teacher.branch,
    });
    toast.success(`Honor ${r.teacher.name}: ${status}`);
  };

  const approveAll = () => {
    rows.filter((r) => !r.run || r.run.status === "Draf").forEach((r) => setStatus(r, "Disetujui"));
  };

  return (
    <PageShell
      title="Honorarium Guru / Payroll"
      subtitle={`Dihitung dari JP × tarif + tunjangan − potongan alpha (${WEEKS_PER_MONTH} pekan efektif per bulan)`}
      actions={
        <>
          <Input type="month" className="h-9 w-[160px]" value={period} onChange={(e) => setPeriod(e.target.value)} />
          {canManage && <Button size="sm" onClick={approveAll}><CheckCircle2 className="h-4 w-4 mr-1" />Setujui semua draf</Button>}
        </>
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={Wallet} label="Total honor periode ini" value={formatRupiah(total)} />
        <MiniStat icon={Banknote} label="Sudah dibayar" value={formatRupiah(paid)} tone="success" />
        <MiniStat icon={FileText} label="Menunggu persetujuan" value={rows.filter((r) => !r.run || r.run.status === "Draf").length} tone="warning" />
        <MiniStat icon={CheckCircle2} label="Siap dibayar" value={rows.filter((r) => r.run?.status === "Disetujui").length} tone="info" />
      </div>

      <Section title={`Rekap honorarium ${fmtDate(`${period}-01`, "MMMM yyyy")}`} description="Setiap persetujuan & pembayaran tercatat di log audit">
        <DataTable
          rows={rows}
          unit="guru"
          filter={{
            search: (r) => `${r.teacher.name} ${r.teacher.nip}`,
            searchPlaceholder: "Cari guru / NIP...",
            filters: [
              { key: "status", label: "Status", get: (r) => r.run?.status ?? "Draf" },
              { key: "employment", label: "Kepegawaian", get: (r) => r.teacher.employment },
              { key: "position", label: "Jabatan", get: (r) => r.teacher.position },
              { key: "alpha", label: "Potongan", get: (r) => (r.alpha > 0 ? "Ada potongan alpha" : "Tanpa potongan") },
              { key: "branch", label: "Cabang", get: (r) => r.teacher.branch },
            ],
          }}
          rowKey={(r) => r.teacher.id}
          columns={[
            { header: "Guru", cell: (r) => <div><p className="font-medium">{r.teacher.name}</p><p className="text-[10px] text-muted-foreground">{r.teacher.employment} · {r.teacher.branch}</p></div> },
            { header: "JP", cell: (r) => r.sessions, className: "text-right" },
            { header: "Mengajar", cell: (r) => formatRupiah(r.result.teaching), className: "text-right whitespace-nowrap" },
            { header: "Tunjangan", cell: (r) => formatRupiah(r.result.allowances), className: "text-right whitespace-nowrap" },
            { header: "Potongan", cell: (r) => r.result.deductions ? <span className="text-red-600">−{formatRupiah(r.result.deductions)}<br /><span className="text-[10px]">{r.alpha}× alpha</span></span> : "-", className: "text-right whitespace-nowrap" },
            { header: "Diterima", cell: (r) => <span className="font-semibold">{formatRupiah(r.result.net)}</span>, className: "text-right whitespace-nowrap" },
            { header: "Status", cell: (r) => <Pill tone={statusTone[r.run?.status ?? "Draf"]}>{r.run?.status ?? "Draf"}</Pill> },
            { header: "", cell: (r) => (
              <div className="flex gap-1.5 justify-end">
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSlip(r)}>Slip</Button>
                {canManage && (!r.run || r.run.status === "Draf") && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setStatus(r, "Disetujui")}>Setujui</Button>}
                {canManage && r.run?.status === "Disetujui" && <Button size="sm" className="h-7 text-xs" onClick={() => setStatus(r, "Dibayar")}>Tandai dibayar</Button>}
              </div>
            ) },
          ]}
        />
      </Section>

      <Dialog open={!!slip} onOpenChange={(o) => !o && setSlip(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Slip honorarium</DialogTitle></DialogHeader>
          {slip && (
            <div className="print-area bg-white text-neutral-900 rounded-lg border p-5 text-sm space-y-3">
              <div className="text-center border-b pb-2">
                <p className="font-bold">{institutionName}</p>
                <p className="text-xs">Slip Honorarium · {fmtDate(`${period}-01`, "MMMM yyyy")}</p>
              </div>
              <div className="text-xs space-y-0.5">
                <p><b>{slip.teacher.name}</b> · NIP {slip.teacher.nip}</p>
                <p>{slip.teacher.position} · {slip.teacher.employment} · {slip.teacher.branch}</p>
              </div>
              <table className="w-full text-xs">
                <tbody>
                  <tr><td>Mengajar ({slip.sessions} JP × {formatRupiah(slip.teacher.ratePerSession)})</td><td className="text-right">{formatRupiah(slip.result.teaching)}</td></tr>
                  <tr><td>Tunjangan tetap</td><td className="text-right">{formatRupiah(slip.teacher.fixedAllowance)}</td></tr>
                  <tr><td>Tunjangan tugas tambahan</td><td className="text-right">{formatRupiah(slip.teacher.extraAllowance)}</td></tr>
                  <tr><td>Potongan alpha ({slip.alpha}×)</td><td className="text-right">−{formatRupiah(slip.result.deductions)}</td></tr>
                  <tr className="border-t font-bold"><td className="pt-1">Total diterima</td><td className="text-right pt-1">{formatRupiah(slip.result.net)}</td></tr>
                </tbody>
              </table>
              <p className="text-[10px] text-neutral-500">Status: {slip.run?.status ?? "Draf"}{slip.run?.paidAt ? ` · dibayar ${fmtDate(slip.run.paidAt)}` : ""}</p>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1" />Cetak</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default Payroll;
