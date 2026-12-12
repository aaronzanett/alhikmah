import { useMemo, useState } from "react";
import { ArrowRight, GraduationCap, RotateCcw, School, TrendingUp, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DataTable, MiniStat, PageShell, Pill, Section, type Tone } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { studentStore, type StudentRecord } from "@/data/studentStore";
import { alumniStore, type Alumnus } from "@/data/complianceData";
import { educationTierStore } from "@/data/admissionData";
import { nextClassName } from "@/lib/educationTiers";
import { TierEditor } from "@/components/students/TierEditor";

type Decision = "Naik" | "Tinggal" | "Lulus";
const decisionTone: Record<Decision, Tone> = { Naik: "success", Tinggal: "warning", Lulus: "primary" };

function nextYear(year: string) {
  const [a, b] = year.split("/").map(Number);
  return `${a + 1}/${b + 1}`;
}

const AcademicYear = () => {
  const { scope, label } = useBranch();
  const { can } = usePermissions();
  const audit = useAudit();
  const canManage = can("academic_year.manage");
  const all = useStore(studentStore);
  const tiers = useStore(educationTierStore);
  /** Next class from the tiers: a name, null = graduates, undefined = level not in any tier (stays until set up). */
  const nextClass = (cls: string) => nextClassName(tiers, cls);
  const active = scope(all, (s) => s.branch).filter((s) => s.status === "Aktif");
  const years = [...new Set(active.map((s) => s.academicYear))].sort().reverse();
  const [fromYear, setFromYear] = useState(years[0] ?? "2024/2025");
  const toYear = nextYear(fromYear);
  const cohort = active.filter((s) => s.academicYear === fromYear);

  const [overrides, setOverrides] = useState<Record<string, Decision>>({});
  const [confirm, setConfirm] = useState(false);

  const defaultDecision = (s: StudentRecord): Decision => {
    const next = nextClass(s.class);
    return next === null ? "Lulus" : next === undefined ? "Tinggal" : "Naik";
  };
  const unmapped = cohort.filter((s) => nextClass(s.class) === undefined);
  const decisionOf = (s: StudentRecord) => overrides[s.nis] ?? defaultDecision(s);

  const counts = { Naik: 0, Tinggal: 0, Lulus: 0 };
  cohort.forEach((s) => { counts[decisionOf(s)]++; });

  const mapping = useMemo(() => {
    const m = new Map<string, { from: string; to: string; n: number }>();
    cohort.forEach((s) => {
      const next = nextClassName(tiers, s.class);
      const to = next === undefined ? "Jenjang belum diatur" : next ?? "Alumni";
      const key = `${s.class}→${to}`;
      m.set(key, { from: s.class, to, n: (m.get(key)?.n ?? 0) + 1 });
    });
    return [...m.values()].sort((a, b) => a.from.localeCompare(b.from));
  }, [cohort, tiers]);

  const apply = () => {
    const gradYear = toYear.split("/")[0];
    const graduates: Alumnus[] = [];
    const changed = new Set(cohort.map((s) => s.nis));
    studentStore.set((prev) => prev.map((s) => {
      if (!changed.has(s.nis)) return s;
      const d = decisionOf(s);
      if (d === "Lulus") {
        graduates.push({
          id: `ALM-${s.nis}`, nis: s.nis, name: s.name, gender: s.gender as "L" | "P", branch: s.branch, entryYear: s.year, graduationYear: gradYear,
          activity: "Lainnya", institution: "-", city: "-", directoryConsent: false, phone: "",
        });
        return { ...s, status: "Alumni", academicYear: fromYear, graduationYear: gradYear, room: "-" };
      }
      return { ...s, class: d === "Naik" ? nextClass(s.class) ?? s.class : s.class, academicYear: toYear };
    }));
    alumniStore.set((prev) => [...graduates.filter((g) => !prev.some((p) => p.nis === g.nis)), ...prev]);
    audit({
      module: "Kenaikan Kelas", action: "bulk", recordId: `${fromYear}→${toYear}`,
      summary: `Tutup tahun ajaran ${fromYear} (${label}): ${counts.Naik} naik, ${counts.Tinggal} tinggal kelas, ${counts.Lulus} lulus`,
      before: { academicYear: fromYear, students: cohort.length }, after: { academicYear: toYear, ...counts },
    });
    toast.success("Tahun ajaran ditutup", { description: `${counts.Naik} naik kelas, ${counts.Lulus} lulus menjadi alumni (persetujuan direktori perlu diminta).` });
    setOverrides({});
    setConfirm(false);
  };

  return (
    <PageShell title="Tutup Tahun Ajaran / Year-End" subtitle="Kenaikan kelas massal, kelulusan, dan pemindahan ke data alumni">
      <div className="flex flex-wrap items-center gap-3 bg-card border rounded-xl p-4">
        <School className="h-5 w-5 text-primary" />
        <Select value={fromYear} onValueChange={(v) => { setFromYear(v); setOverrides({}); }}>
          <SelectTrigger className="w-[150px] h-9"><SelectValue /></SelectTrigger>
          <SelectContent>{years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
        </Select>
        <ArrowRight className="h-4 w-4 text-muted-foreground" />
        <Pill tone="primary" className="text-xs px-3 py-1">{toYear}</Pill>
        <span className="text-xs text-muted-foreground">Cakupan: {label}</span>
        <div className="ml-auto flex gap-2">
          {canManage && <TierEditor triggerLabel="Atur jenjang" />}
          {canManage && <Button size="sm" disabled={!cohort.length} onClick={() => setConfirm(true)}>Proses {cohort.length} santri</Button>}
        </div>
      </div>
      {unmapped.length > 0 && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          {unmapped.length} santri berada di kelas yang tingkatnya belum masuk jenjang mana pun ({[...new Set(unmapped.map((s) => s.class))].join(", ")}). Mereka ditandai tinggal kelas sampai tingkatnya ditambahkan di "Atur jenjang".
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={School} label={`Santri aktif ${fromYear}`} value={cohort.length} />
        <MiniStat icon={TrendingUp} label="Naik kelas" value={counts.Naik} tone="success" />
        <MiniStat icon={RotateCcw} label="Tinggal kelas" value={counts.Tinggal} tone="warning" />
        <MiniStat icon={GraduationCap} label="Lulus → alumni" value={counts.Lulus} tone="primary" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Section title="Pemetaan kelas" description={`Otomatis dari jenjang: ${tiers.map((t) => `${t.levels.join("→")}→${t.after === "alumni" ? "Alumni" : tiers.find((x) => x.id === t.after)?.levels[0] ?? "?"}`).join(" · ")}`} className="lg:col-span-1">
          <DataTable
            rows={mapping}
            unit="kelas"
            filter={{
              search: (m) => `${m.from} ${m.to}`,
              searchPlaceholder: "Cari kelas...",
              filters: [{ key: "to", label: "Tujuan", get: (m) => (m.to === "Alumni" ? "Lulus" : "Naik kelas") }],
            }}
            rowKey={(m) => `${m.from}-${m.to}`}
            columns={[
              { header: "Dari", cell: (m) => <Pill>{m.from}</Pill> },
              { header: "Ke", cell: (m) => <Pill tone={m.to === "Alumni" ? "primary" : m.to === "Jenjang belum diatur" ? "warning" : "success"}>{m.to}</Pill> },
              { header: "Santri", cell: (m) => m.n, className: "text-right" },
            ]}
          />
        </Section>
        <Section title="Keputusan per santri" description="Ubah untuk santri yang tinggal kelas atau ditunda kelulusannya" className="lg:col-span-2">
          <DataTable
            rows={[...cohort].sort((a, b) => a.class.localeCompare(b.class) || a.name.localeCompare(b.name))}
            unit="santri"
            filter={{
              search: (s) => `${s.name} ${s.nis}`,
              searchPlaceholder: "Cari santri / NIS...",
              filters: [
                { key: "class", label: "Kelas", get: (s) => s.class },
                { key: "decision", label: "Keputusan", get: (s) => decisionOf(s) },
                { key: "gender", label: "L/P", get: (s) => s.gender },
                { key: "branch", label: "Cabang", get: (s) => s.branch },
              ],
            }}
            rowKey={(s) => s.nis}
            columns={[
              { header: "Santri", cell: (s) => <div><p className="font-medium">{s.name}</p><p className="text-[10px] text-muted-foreground">{s.nis} · {s.branch}</p></div> },
              { header: "Kelas", cell: (s) => <span className="text-xs whitespace-nowrap">{s.class} → {decisionOf(s) === "Naik" ? nextClass(s.class) : decisionOf(s) === "Lulus" ? "Alumni" : s.class}</span> },
              { header: "Keputusan", cell: (s) => {
                const next = nextClass(s.class);
                const opts: Decision[] = next === null ? ["Lulus", "Tinggal"] : next === undefined ? ["Tinggal", "Lulus"] : ["Naik", "Tinggal"];
                return canManage ? (
                  <div className="flex gap-1">
                    {opts.map((o) => (
                      <button key={o} onClick={() => setOverrides((p) => ({ ...p, [s.nis]: o }))}
                        className={`px-2 py-0.5 rounded-full text-[10px] border ${decisionOf(s) === o ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"}`}>
                        {o === "Tinggal" ? "Tinggal kelas" : o}
                      </button>
                    ))}
                  </div>
                ) : <Pill tone={decisionTone[decisionOf(s)]}>{decisionOf(s)}</Pill>;
              } },
            ]}
          />
        </Section>
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" />Tutup tahun ajaran {fromYear}?</AlertDialogTitle>
            <AlertDialogDescription>
              {counts.Naik} santri naik kelas, {counts.Tinggal} tinggal kelas, dan {counts.Lulus} santri lulus dan dipindahkan ke data alumni.
              Perubahan dicatat di log audit. Pastikan backup harian terbaru tersedia (<Link to="/backup" className="underline">Backup</Link>) sebelum melanjutkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={apply}>Ya, proses</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  );
};

export default AcademicYear;
