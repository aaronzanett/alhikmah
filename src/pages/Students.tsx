import { CrudPage, ExcelConfig } from "@/components/CrudPage";
import { StudentRelated } from "@/components/related/Related";
import { Badge } from "@/components/ui/badge";
import { classStore, roomStore, useBranchOptions } from "@/data/schoolData";
import { studentStore, type StudentRecord } from "@/data/studentStore";
import { appliesToProgram, useProgramScope } from "@/hooks/use-program-scope";
import { useStore } from "@/lib/store";
import { useCallback, useState } from "react";
import { StudentGroups, type GroupBy } from "@/components/students/StudentGroups";
import { educationTierStore, virtualAccountStore } from "@/data/admissionData";
import { Button } from "@/components/ui/button";
import { Landmark, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { usePermissions } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { tierOfClass } from "@/lib/educationTiers";

const statusVariant = (status: string) => {
  switch (status) {
    case "Aktif": return "default";
    case "Cuti": return "secondary";
    case "Alumni": return "outline";
    default: return "default";
  }
};

type Student = StudentRecord;

/** Options for a class/room select: those of the santri's branch and program, keeping the current value. */
function placementOptions<R extends { name: string; branch: string; programs?: string[] }>(rows: R[], form: Record<string, unknown>, key: string) {
  const branch = String(form.branch ?? "");
  const program = String(form.program ?? "") || undefined;
  // The same class name (e.g. X-A) exists in several branches, so list each name once.
  const names = [...new Set(rows
    .filter((r) => (!branch || r.branch === branch) && appliesToProgram(r.programs, program))
    .map((r) => r.name))]
    .sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
  const current = String(form[key] ?? "");
  if (current && !names.includes(current)) names.unshift(current);
  return names.map((n) => ({ value: n, label: n }));
}

const excelConfig: ExcelConfig<Student> = {
  enabled: true,
  columnMap: [
    { excelHeader: ["NIS", "nis"], dataKey: "nis" },
    { excelHeader: ["Nama", "Name", "nama", "name"], dataKey: "name" },
    { excelHeader: ["L/P", "Gender", "gender", "Jenis Kelamin"], dataKey: "gender" },
    { excelHeader: ["Cabang", "Branch", "branch", "cabang"], dataKey: "branch" },
    { excelHeader: ["Kelas", "Class", "class", "kelas"], dataKey: "class" },
    { excelHeader: ["Kamar", "Room", "room", "kamar"], dataKey: "room" },
    { excelHeader: ["Tahun", "Year", "year", "tahun", "Tahun Masuk"], dataKey: "year" },
    { excelHeader: ["Tahun Ajaran", "Academic Year", "tahun ajaran"], dataKey: "academicYear" },
    { excelHeader: ["Status", "status"], dataKey: "status" },
  ],
  exportColumns: [
    { header: "NIS", key: "nis" },
    { header: "Nama", key: "name" },
    { header: "L/P", key: "gender" },
    { header: "Cabang", key: "branch" },
    { header: "Kelas", key: "class" },
    { header: "Kamar", key: "room" },
    { header: "Tahun Masuk", key: "year" },
    { header: "Tahun Ajaran", key: "academicYear" },
    { header: "Status", key: "status" },
  ],
  templateData: [
    { "NIS": "2024001", "Nama": "Ahmad Fauzi", "L/P": "L", "Cabang": "Pusat", "Kelas": "X-A", "Kamar": "Asrama 1 - K.01", "Tahun Masuk": "2024", "Tahun Ajaran": "2024/2025", "Status": "Aktif" },
    { "NIS": "2024002", "Nama": "Siti Aisyah", "L/P": "P", "Cabang": "Pusat", "Kelas": "X-B", "Kamar": "Asrama 2 - K.05", "Tahun Masuk": "2024", "Tahun Ajaran": "2024/2025", "Status": "Aktif" },
  ],
  fileName: "data-santri",
};

const Students = () => {
  const students = useStore(studentStore);
  const branchOptions = useBranchOptions();
  const classes = useStore(classStore);
  const rooms = useStore(roomStore);
  const scope = useProgramScope();
  const tiers = useStore(educationTierStore);
  const vas = useStore(virtualAccountStore);
  const vaOf = (nis: string) => vas.find((v) => v.nis === nis);
  const { can } = usePermissions();
  const { scope: branchScope } = useBranch();
  const missingVa = branchScope(students, (s) => s.branch).filter((s) => s.status === "Aktif" && !vaOf(s.nis)).length;
  const [vaBusy, setVaBusy] = useState(false);
  const backfillVa = async () => {
    setVaBusy(true);
    try {
      const r = await api<{ created: number }>("/admissions/va/backfill", { body: {} });
      virtualAccountStore.reset();
      toast.success(`Virtual account dibuat untuk ${r.created} santri`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal membuat virtual account.");
    } finally {
      setVaBusy(false);
    }
  };
  // Clicking a group card filters the table (active santri of that class / room / program / tier).
  const [group, setGroup] = useState<{ key: GroupBy; value: string } | null>(null);
  const [preset, setPreset] = useState<Record<string, string>>({});
  const selectGroup = (sel: { key: GroupBy; value: string } | null) => {
    setGroup(sel);
    setPreset(sel ? { status: "Aktif", [sel.key]: sel.value } : {});
  };
  // If the filter bar is cleared or changed by hand, the card is no longer selected.
  const onFiltersChange = useCallback((f: Record<string, string>) => {
    setGroup((g) => (g && f[g.key] !== g.value ? null : g));
  }, []);

  return (
    <CrudPage<Student>
      title="Santri / Students"
      subtitle="Kelola data santri pesantren"
      idKey="id"
      searchPlaceholder="Cari santri... / Search students..."
      searchKeys={["name", "nis", "branch", "class"]}
      addLabel="Tambah Santri"
      initialData={students}
      onDataChange={(rows) => studentStore.set(rows)}
      branchKey="branch"
      auditModule="Santri"
      excelConfig={excelConfig}
      presetFilters={preset}
      onFiltersChange={onFiltersChange}
      toolbarExtra={can("payments.manage") && missingVa > 0 && (
        <Button size="sm" variant="outline" onClick={backfillVa} disabled={vaBusy} title="Santri aktif yang belum punya virtual account">
          {vaBusy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" /> : <Landmark className="mr-1 h-4 w-4" aria-hidden="true" />}
          Buat VA ({missingVa})
        </Button>
      )}
      headerExtra={<StudentGroups students={students} programTitle={scope.titleOf} selected={group} onSelect={selectGroup} />}
      filters={[
        { key: "tier", label: "Jenjang", options: tiers.map((t) => ({ value: t.id, label: t.name })), match: (row, v) => tierOfClass(tiers, String(row.class ?? ""))?.id === v },
        { key: "academicYear", label: "Tahun Ajaran" },
        { key: "program", label: "Program", options: scope.options },
        { key: "class", label: "Kelas" },
        { key: "room", label: "Kamar" },
        { key: "year", label: "Tahun Masuk" },
        { key: "gender", label: "Gender", options: [{ value: "L", label: "Laki-laki" }, { value: "P", label: "Perempuan" }] },
        { key: "branch", label: "Cabang", options: branchOptions },
        { key: "status", label: "Status", options: [{ value: "Aktif", label: "Aktif" }, { value: "Cuti", label: "Cuti" }, { value: "Alumni", label: "Alumni" }] },
      ]}
      columns={[
        { key: "nis", label: "NIS", className: "font-mono text-xs" },
        { key: "name", label: "Nama / Name", className: "font-medium" },
        { key: "gender", label: "L/P", className: "text-xs" },
        { key: "branch", label: "Cabang / Branch", className: "text-xs" },
        { key: "program", label: "Program", className: "text-xs", render: (val) => (val ? scope.titleOf(String(val)) : <span className="text-muted-foreground">Belum diatur</span>) },
        {
          key: "class", label: "Kelas / Class", className: "text-xs",
          render: (val) => (
            <span className="flex flex-col">
              <span>{val}</span>
              {tierOfClass(tiers, String(val ?? "")) && <span className="text-[10px] text-muted-foreground">{tierOfClass(tiers, String(val))!.name}</span>}
            </span>
          ),
        },
        { key: "room", label: "Kamar / Room", className: "text-xs" },
        { key: "va" as keyof Student & string, label: "Virtual Account", className: "text-xs", render: (_v, row) => { const va = vaOf(row.nis); return va ? <span className="font-mono">{va.bankName} {va.vaNumber}</span> : <span className="text-muted-foreground">Belum ada</span>; } },
        { key: "academicYear", label: "Tahun Ajaran", className: "text-xs" },
        { key: "status", label: "Status", render: (val) => <Badge variant={statusVariant(val)} className="text-[10px]">{val}</Badge> },
      ]}
      detailTitle={(s) => `${s.name} · NIS ${s.nis}`}
      detailFields={[
        { key: "nis", label: "NIS" },
        { key: "name", label: "Nama" },
        { key: "gender", label: "L/P", render: (v) => <p className="text-sm font-medium">{v === "L" ? "Laki-laki" : v === "P" ? "Perempuan" : "-"}</p> },
        { key: "status", label: "Status", type: "badge" },
        { key: "branch", label: "Cabang" },
        { key: "program", label: "Program", render: (v) => <p className="text-sm font-medium">{v ? scope.titleOf(String(v)) : "-"}</p> },
        { key: "class", label: "Kelas", render: (v) => <p className="text-sm font-medium">{String(v || "-")}{tierOfClass(tiers, String(v ?? "")) ? ` · ${tierOfClass(tiers, String(v))!.name}` : ""}</p> },
        { key: "room", label: "Kamar" },
        { key: "year", label: "Tahun masuk" },
        { key: "academicYear", label: "Tahun ajaran" },
        { key: "birthDate" as keyof Student & string, label: "Tanggal lahir" },
        { key: "address" as keyof Student & string, label: "Alamat", type: "long-text" },
      ]}
      detailExtra={(s) => <StudentRelated student={s} />}
      formFields={[
        { key: "nis", label: "NIS", type: "text", placeholder: "2024001" },
        { key: "name", label: "Nama Lengkap / Full Name", type: "text", placeholder: "Nama santri" },
        { key: "gender", label: "Jenis Kelamin / Gender", type: "select", options: [{ value: "L", label: "Laki-laki / Male" }, { value: "P", label: "Perempuan / Female" }] },
        { key: "branch", label: "Cabang / Branch", type: "select", options: branchOptions },
        { key: "program", label: "Program", type: "select", options: scope.options, placeholder: "Pilih program", hint: "Menentukan SPP, kelas, dan kamar yang tersedia." },
        { key: "class", label: "Kelas / Class", type: "select", placeholder: "Pilih kelas", getOptions: (f) => placementOptions(classes, f, "class"), hint: "Hanya kelas di cabang & program santri ini." },
        { key: "room", label: "Kamar / Room", type: "select", placeholder: "Pilih kamar", getOptions: (f) => placementOptions(rooms, f, "room"), hint: "Hanya kamar di cabang & program santri ini." },
        { key: "year", label: "Tahun Masuk / Admission Year", type: "number", placeholder: "2024" },
        { key: "academicYear", label: "Tahun Ajaran / Academic Year", type: "select", options: [{ value: "2024/2025", label: "2024/2025" }, { value: "2023/2024", label: "2023/2024" }, { value: "2022/2023", label: "2022/2023" }] },
        { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif" }, { value: "Cuti", label: "Cuti" }, { value: "Alumni", label: "Alumni" }] },
      ]}
    />
  );
};

export default Students;
