import { useMemo, useState } from "react";
import { notifyGuardians, rupiah } from "@/lib/notify";
import { AlertTriangle, CalendarPlus, CircleDollarSign, Percent, Receipt } from "lucide-react";
import { toast } from "sonner";
import { CrudPage } from "@/components/CrudPage";
import { StudentCard } from "@/components/related/Related";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MiniStat } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { billStatus, calculateBill, formatRupiah, generateMonthlyBills, parseRupiah, summarizeBills } from "@/lib/finance";
import { fmtDate, today } from "@/lib/dates";
import { useBranchOptions } from "@/data/schoolData";
import { studentStore } from "@/data/studentStore";
import { billStore, type BillRow } from "@/data/financeData";
import { programStore } from "@/data/programsData";
import { Switch } from "@/components/ui/switch";

const statusColor = (s: string) => {
  switch (s) {
    case "Lunas": return "default";
    case "Belum Bayar": return "secondary";
    case "Terlambat": return "destructive";
    default: return "default";
  }
};

const CATEGORIES = [
  { value: "SPP", label: "SPP / Tuition" }, { value: "Makan", label: "Makan / Meals" },
  { value: "Buku", label: "Buku / Books" }, { value: "Lainnya", label: "Lainnya / Other" },
];

const nextMonth = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 7);
};

/** Recompute total & overdue status from amount/discount/due date. */
function normalizeBill(b: BillRow): BillRow {
  const { discount, total } = calculateBill(parseRupiah(b.amount), { type: "nominal", value: parseRupiah(b.discount) });
  const status = b.status === "Lunas" ? "Lunas" : billStatus({ dueDate: b.dueDate }, today());
  return { ...b, amount: parseRupiah(b.amount), discount, total, period: b.period || b.dueDate.slice(0, 7), status };
}

const Bills = () => {
  const branchOptions = useBranchOptions();
  const { scope, branch, label } = useBranch();
  const { can } = usePermissions();
  const audit = useAudit();
  const bills = useStore(billStore);
  const students = useStore(studentStore);
  const [version, setVersion] = useState(0);
  const [genOpen, setGenOpen] = useState(false);
  const [gen, setGen] = useState({ category: "SPP", period: nextMonth(), amount: "750000", dueDay: "10", programSpp: true });
  const programs = useStore(programStore);

  // SPP can differ per program (Admin › Info Pendaftaran › Biaya); santri without a program pay the amount entered.
  const programAmounts = useMemo(() => {
    if (gen.category !== "SPP" || !gen.programSpp) return undefined;
    const tuition = new Map(programs.map((p) => [p.id, parseRupiah(p.tuition)]));
    const out: Record<string, number> = {};
    for (const s of students) {
      const t = s.program ? tuition.get(s.program) : 0;
      if (t) out[s.nis] = t;
    }
    return out;
  }, [gen.category, gen.programSpp, programs, students]);

  const scoped = useMemo(() => scope(bills.map(normalizeBill), (b) => b.branch), [bills, scope]);
  const summary = summarizeBills(scoped.map((b) => ({ total: parseRupiah(b.total), status: b.status })));
  const preview = useMemo(() => {
    try {
      return generateMonthlyBills(
        scope(students, (s) => s.branch).map((s) => ({ nis: s.nis, name: s.name, branch: s.branch, status: s.status })),
        { category: gen.category, period: gen.period, amount: parseRupiah(gen.amount), dueDay: Number(gen.dueDay), existing: bills, amounts: programAmounts },
      );
    } catch {
      return [];
    }
  }, [students, scope, gen, bills, programAmounts]);
  const programBreakdown = useMemo(() => {
    if (!programAmounts) return [];
    const byNis = new Map(students.map((s) => [s.nis, s.program]));
    const groups = new Map<string, { label: string; count: number; amount: number }>();
    for (const b of preview) {
      const pid = programAmounts[b.nis] ? byNis.get(b.nis) ?? "" : "";
      const label = pid ? programs.find((p) => p.id === pid)?.title ?? pid : "SPP umum";
      const g = groups.get(label) ?? { label, count: 0, amount: b.amount };
      g.count += 1;
      groups.set(label, g);
    }
    return [...groups.values()];
  }, [preview, programAmounts, programs, students]);

  const generate = () => {
    if (!preview.length) return toast.error("Tidak ada tagihan baru untuk dibuat");
    billStore.set((prev) => [
      ...preview,
      ...prev,
    ]);
    audit({
      module: "Tagihan", action: "bulk", recordId: `${gen.category}-${gen.period}`,
      summary: `Generate ${preview.length} tagihan ${gen.category} ${gen.period} (${label}) @ ${programAmounts ? "SPP per program" : formatRupiah(parseRupiah(gen.amount))}`,
      after: { count: preview.length, total: preview.reduce((s, b) => s + b.total, 0) },
    });
    void notifyGuardians(preview.map((b) => ({
      trigger: "bill_created" as const, nis: b.nis, ref: b.id, link: "/portal/bills",
      vars: { kategori: b.category, periode: b.period ?? "", nominal: rupiah(b.total), jatuh_tempo: b.dueDate ? fmtDate(b.dueDate) : "-" },
    })));
    toast.success(`${preview.length} tagihan dibuat`, { description: "Notifikasi 'Tagihan baru terbit' masuk ke portal wali." });
    setGenOpen(false);
    setVersion((v) => v + 1);
  };

  return (
    <>
      <CrudPage<BillRow>
        key={`${version}-${branch}`}
        title="Tagihan / Bills"
        subtitle="Kelola tagihan santri — total & status terlambat dihitung otomatis"
        idKey="id"
        branchKey="branch"
        auditModule="Tagihan"
        normalize={normalizeBill}
        onDataChange={(rows) => billStore.set(rows)}
        searchPlaceholder="Cari tagihan... / Search bills..."
        searchKeys={["student", "nis", "category", "status", "period"]}
        addLabel="Tambah Tagihan"
        readOnly={!can("bills.manage")}
        initialData={bills.map(normalizeBill)}
        dateKey="dueDate"
        dateLabel="Jatuh tempo"
        headerExtra={
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <MiniStat icon={Receipt} label="Total ditagihkan" value={formatRupiah(summary.billed)} hint={`${summary.count} tagihan`} />
            <MiniStat icon={CircleDollarSign} label="Terkumpul" value={formatRupiah(summary.collected)} tone="success" />
            <MiniStat icon={AlertTriangle} label="Tunggakan" value={formatRupiah(summary.outstanding)} hint={`${summary.overdueCount} terlambat`} tone="danger" />
            <MiniStat icon={Percent} label="Tingkat koleksi" value={`${summary.collectionRate}%`} tone="info" />
          </div>
        }
        toolbarExtra={can("bills.manage") && (
          <Button size="sm" variant="outline" onClick={() => setGenOpen(true)}><CalendarPlus className="h-4 w-4 mr-1" />Generate bulanan</Button>
        )}
        filters={[
          { key: "branch", label: "Cabang", options: branchOptions },
          { key: "category", label: "Kategori", options: CATEGORIES.map((c) => ({ value: c.value, label: c.value })) },
          { key: "period", label: "Periode" },
          { key: "status", label: "Status", options: ["Lunas", "Belum Bayar", "Terlambat"].map((v) => ({ value: v, label: v })) },
        ]}
        columns={[
          { key: "student", label: "Santri / Student", className: "font-medium", render: (val, row) => <span className="flex flex-col"><span>{val}</span><span className="font-mono text-[10px] text-muted-foreground">{row.nis}</span></span> },
          { key: "category", label: "Kategori" },
          { key: "period", label: "Periode", className: "text-xs" },
          { key: "amount", label: "Jumlah", render: (val) => formatRupiah(parseRupiah(val)) },
          { key: "discount", label: "Diskon", render: (val) => formatRupiah(parseRupiah(val)) },
          { key: "total", label: "Total", render: (val) => <span className="font-semibold">{formatRupiah(parseRupiah(val))}</span> },
          { key: "dueDate", label: "Jatuh Tempo" },
          { key: "branch", label: "Cabang", className: "text-xs" },
          { key: "status", label: "Status", render: (val) => <Badge variant={statusColor(val)} className="text-[10px]">{val}</Badge> },
        ]}
        detailTitle={(b) => `Tagihan ${b.category} · ${b.student}`}
        detailFields={[
          { key: "id", label: "No. tagihan" },
          { key: "status", label: "Status", type: "badge" },
          { key: "category", label: "Kategori" },
          { key: "period", label: "Periode" },
          { key: "amount", label: "Jumlah", render: (v) => <p className="text-sm font-medium">{formatRupiah(parseRupiah(v))}</p> },
          { key: "discount", label: "Diskon", render: (v) => <p className="text-sm font-medium">{formatRupiah(parseRupiah(v))}</p> },
          { key: "total", label: "Total", render: (v) => <p className="text-sm font-bold">{formatRupiah(parseRupiah(v))}</p> },
          { key: "dueDate", label: "Jatuh tempo" },
          { key: "paidAt", label: "Dibayar", render: (v) => <p className="text-sm font-medium">{String(v || "-")}</p> },
          { key: "branch", label: "Cabang" },
        ]}
        detailExtra={(b) => {
          const st = students.find((x) => x.nis === b.nis || x.name === b.student);
          return st ? <StudentCard student={st} /> : null;
        }}
        formFields={[
          { key: "student", label: "Santri / Student", type: "select", options: scope(students, (s) => s.branch).filter((s) => s.status === "Aktif").map((s) => ({ value: s.name, label: `${s.name} (${s.nis})` })) },
          { key: "branch", label: "Cabang / Branch", type: "select", options: branchOptions },
          { key: "category", label: "Kategori / Category", type: "select", options: CATEGORIES },
          { key: "amount", label: "Jumlah / Amount", type: "number", placeholder: "600000" },
          { key: "discount", label: "Diskon (nominal) / Discount", type: "number", placeholder: "0" },
          { key: "dueDate", label: "Jatuh Tempo / Due Date", type: "date" },
          { key: "status", label: "Status", type: "select", options: [{ value: "Belum Bayar", label: "Belum Bayar / Unpaid" }, { value: "Lunas", label: "Lunas / Paid" }] },
        ]}
      />

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate tagihan bulanan</DialogTitle>
            <DialogDescription>Membuat tagihan untuk semua santri aktif di {label}. Santri yang sudah punya tagihan kategori & periode yang sama dilewati.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Kategori</Label>
              <Select value={gen.category} onValueChange={(v) => setGen((g) => ({ ...g, category: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Periode</Label><Input type="month" value={gen.period} onChange={(e) => setGen((g) => ({ ...g, period: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>{gen.category === "SPP" && gen.programSpp ? "SPP umum (Rp)" : "Nominal (Rp)"}</Label><Input inputMode="numeric" value={gen.amount} onChange={(e) => setGen((g) => ({ ...g, amount: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Tanggal jatuh tempo</Label><Input type="number" min={1} max={31} value={gen.dueDay} onChange={(e) => setGen((g) => ({ ...g, dueDay: e.target.value }))} /></div>
          </div>
          {gen.category === "SPP" && (
            <label className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm">
              <span>
                <span className="font-medium">Ikuti SPP per program</span>
                <span className="block text-xs text-muted-foreground">Santri memakai SPP programnya; yang belum punya program atau SPP program memakai SPP umum.</span>
              </span>
              <Switch checked={gen.programSpp} onCheckedChange={(v) => setGen((g) => ({ ...g, programSpp: v }))} aria-label="Ikuti SPP per program" />
            </label>
          )}
          <div className="rounded-lg bg-muted/40 p-3 text-sm">
            {programBreakdown.length > 0 && (
              <ul className="mb-2 space-y-0.5 text-xs text-muted-foreground">
                {programBreakdown.map((g) => <li key={g.label}>{g.label}: {g.count} × {formatRupiah(g.amount)}</li>)}
              </ul>
            )}
            <b>{preview.length}</b> tagihan baru · total <b>{formatRupiah(preview.reduce((s, b) => s + b.total, 0))}</b>
            {preview.length > 0 && <p className="text-[11px] text-muted-foreground mt-0.5">Jatuh tempo {preview[0].dueDate}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenOpen(false)}>Batal</Button>
            <Button onClick={generate} disabled={!preview.length}>Buat {preview.length} tagihan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Bills;
