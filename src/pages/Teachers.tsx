import { useMemo, useState } from "react";
import { AlertTriangle, CalendarRange, ClipboardCheck, GraduationCap, Plus, RefreshCw, UserSquare2 } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CrudPage } from "@/components/CrudPage";
import { DataTable, MiniStat, PageShell, Pill, Section, type Tone } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { newId, useStore } from "@/lib/store";
import { formatRupiah } from "@/lib/finance";
import { fmtDate, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { useBranchOptions } from "@/data/schoolData";
import {
  DAYS, PERIODS, assignmentStore, buildSchedule, scheduleStore, teacherAttendanceStore, teacherStore,
  type Teacher, type TeacherAttendanceStatus, type TeachingAssignment,
} from "@/data/teacherData";

const attTone: Record<TeacherAttendanceStatus, Tone> = { Hadir: "success", Izin: "info", Sakit: "warning", "Dinas Luar": "primary", Alpha: "danger" };
const ATT_STATUSES: TeacherAttendanceStatus[] = ["Hadir", "Izin", "Sakit", "Dinas Luar", "Alpha"];
const SUBJECTS = ["Fiqih", "Nahwu", "Sharaf", "Bahasa Arab", "Tahfidz", "Tajwid", "Hadits", "Aqidah Akhlak", "Matematika", "Bahasa Inggris", "IPA", "Bahasa Indonesia"];
const CLASSES = ["X-A", "X-B", "X-C", "XI-A", "XI-B", "XII-A", "XII-B"];

const Teachers = () => {
  const branchOptions = useBranchOptions();
  const { scope, branch } = useBranch();
  const { can } = usePermissions();
  const canManage = can("teachers.manage");
  const teachersAll = useStore(teacherStore);
  const teachers = scope(teachersAll, (t) => t.branch);
  const assignments = scope(useStore(assignmentStore), (a) => a.branch);
  const schedule = scope(useStore(scheduleStore), (s) => s.branch);
  const attendance = scope(useStore(teacherAttendanceStore), (a) => a.branch);

  const classOptions = [...new Set(assignments.map((a) => a.className))].sort();
  const [scheduleClass, setScheduleClass] = useState(classOptions[0] ?? "X-A");
  const [attDate, setAttDate] = useState(today());
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({ teacherId: "", subject: "", className: "", sessionsPerWeek: "2" });

  const loadByTeacher = useMemo(() => {
    const m = new Map<string, number>();
    assignments.forEach((a) => m.set(a.teacherId, (m.get(a.teacherId) ?? 0) + a.sessionsPerWeek));
    return m;
  }, [assignments]);

  const conflicts = useMemo(() => {
    const seen = new Map<string, number>();
    schedule.forEach((s) => {
      const k = `${s.teacher}|${s.day}|${s.period}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
    });
    return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k));
  }, [schedule]);

  const unscheduled = assignments.map((a) => ({ a, missing: a.sessionsPerWeek - schedule.filter((s) => s.assignmentId === a.id).length })).filter((x) => x.missing > 0);
  const todayAtt = attendance.filter((a) => a.date === attDate);

  const addAssignment = () => {
    const t = teachers.find((x) => x.id === assignForm.teacherId);
    if (!t || !assignForm.subject || !assignForm.className) return toast.error("Lengkapi guru, mapel, dan kelas");
    const a: TeachingAssignment = {
      id: newId("TGS"), teacherId: t.id, teacher: t.name, branch: t.branch, subject: assignForm.subject, className: assignForm.className,
      sessionsPerWeek: Math.max(1, Number(assignForm.sessionsPerWeek) || 1), academicYear: "2025/2026",
    };
    assignmentStore.set((prev) => [...prev, a]);
    toast.success("Penugasan ditambahkan", { description: "Klik 'Susun otomatis' di tab Jadwal untuk menempatkannya." });
    setAssignOpen(false);
  };

  const regenerate = () => {
    scheduleStore.set(buildSchedule(assignmentStore.get()));
    toast.success("Jadwal disusun ulang tanpa bentrok guru/kelas");
  };

  const setAtt = (teacherId: string, status: TeacherAttendanceStatus) => {
    const t = teachersAll.find((x) => x.id === teacherId)!;
    teacherAttendanceStore.set((prev) => {
      const exists = prev.find((a) => a.teacherId === teacherId && a.date === attDate);
      if (exists) return prev.map((a) => (a === exists ? { ...a, status, checkIn: status === "Hadir" ? a.checkIn ?? new Date().toTimeString().slice(0, 5) : undefined } : a));
      return [...prev, { id: newId("ABG"), date: attDate, teacherId, teacher: t.name, branch: t.branch, status, checkIn: status === "Hadir" ? new Date().toTimeString().slice(0, 5) : undefined }];
    });
  };

  return (
    <PageShell
      title="Guru & Ustadz / Teachers"
      subtitle="Data pengajar, penugasan mengajar, jadwal pelajaran, dan absensi guru"
      actions={can("payroll.view") && <Button asChild size="sm" variant="outline"><Link to="/payroll">Honorarium →</Link></Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={UserSquare2} label="Pengajar aktif" value={teachers.filter((t) => t.status === "Aktif").length} />
        <MiniStat icon={GraduationCap} label="Penugasan mengajar" value={assignments.length} tone="info" />
        <MiniStat icon={ClipboardCheck} label="Hadir hari ini" value={`${attendance.filter((a) => a.date === today() && a.status === "Hadir").length}/${teachers.length}`} tone="success" />
        <MiniStat icon={AlertTriangle} label="Bentrok / belum terjadwal" value={`${conflicts.size} / ${unscheduled.length}`} tone={conflicts.size || unscheduled.length ? "warning" : "success"} />
      </div>

      <Tabs defaultValue="data">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="data">Data Guru</TabsTrigger>
          <TabsTrigger value="assign">Penugasan</TabsTrigger>
          <TabsTrigger value="schedule">Jadwal</TabsTrigger>
          <TabsTrigger value="attendance">Absensi Guru</TabsTrigger>
        </TabsList>

        <TabsContent value="data" className="mt-4">
          <CrudPage<Teacher>
            title="Data Guru"
            subtitle="Profil, status kepegawaian, dan tarif honor"
            idKey="id"
            branchKey="branch"
            readOnly={!canManage}
            initialData={teachersAll}
            onDataChange={(rows) => teacherStore.set(rows)}
            searchKeys={["name", "nip", "expertise"]}
            searchPlaceholder="Cari guru..."
            addLabel="Tambah Guru"
            filters={[
              { key: "branch", label: "Cabang", options: branchOptions },
              { key: "employment", label: "Status", options: ["Tetap", "Honorer", "Pengabdian"].map((v) => ({ value: v, label: v })) },
              { key: "position", label: "Jabatan" },
              { key: "expertise", label: "Keahlian" },
            ]}
            columns={[
              { key: "nip", label: "NIP", className: "font-mono text-xs" },
              { key: "name", label: "Nama", className: "font-medium" },
              { key: "position", label: "Jabatan", className: "text-xs" },
              { key: "employment", label: "Status", render: (v) => <Pill tone={v === "Tetap" ? "primary" : "muted"}>{v}</Pill> },
              { key: "expertise", label: "Keahlian", className: "text-xs" },
              { key: "branch", label: "Cabang", className: "text-xs" },
              { key: "ratePerSession", label: "Honor/JP", render: (v) => <span className="text-xs">{formatRupiah(Number(v))}</span> },
            ]}
            formFields={[
              { key: "nip", label: "NIP", type: "text" },
              { key: "name", label: "Nama lengkap", type: "text" },
              { key: "gender", label: "L/P", type: "select", options: [{ value: "L", label: "Laki-laki" }, { value: "P", label: "Perempuan" }] },
              { key: "branch", label: "Cabang", type: "select", options: branchOptions },
              { key: "position", label: "Jabatan", type: "select", options: ["Ustadz/Ustadzah", "Wali Kelas", "Musyrif", "Kepala Bidang"].map((v) => ({ value: v, label: v })) },
              { key: "employment", label: "Status kepegawaian", type: "select", options: ["Tetap", "Honorer", "Pengabdian"].map((v) => ({ value: v, label: v })) },
              { key: "expertise", label: "Keahlian", type: "text" },
              { key: "phone", label: "Telepon", type: "text" },
              { key: "ratePerSession", label: "Honor per JP (Rp)", type: "number" },
              { key: "fixedAllowance", label: "Tunjangan tetap (Rp)", type: "number" },
              { key: "extraAllowance", label: "Tunjangan tugas tambahan (Rp)", type: "number" },
              { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif" }, { value: "Nonaktif", label: "Nonaktif" }] },
            ]}
          />
        </TabsContent>

        <TabsContent value="assign" className="mt-4">
          <Section
            title="Penugasan mengajar 2025/2026"
            description="Beban mengajar per guru dihitung dari jumlah jam pelajaran (JP) per pekan"
            actions={canManage && <Button size="sm" onClick={() => setAssignOpen(true)}><Plus className="h-4 w-4 mr-1" />Tambah</Button>}
          >
            <DataTable
              rows={assignments}
              unit="penugasan"
              filter={{
                search: (a) => `${a.teacher} ${a.subject} ${a.className}`,
                searchPlaceholder: "Cari guru / mapel / kelas...",
                filters: [
                  { key: "teacher", label: "Guru", get: (a) => a.teacher },
                  { key: "subject", label: "Mapel", get: (a) => a.subject },
                  { key: "className", label: "Kelas", get: (a) => a.className },
                  { key: "load", label: "Beban guru", get: (a) => { const l = loadByTeacher.get(a.teacherId) ?? 0; return l > 24 ? "> 24 JP" : l > 18 ? "19–24 JP" : "≤ 18 JP"; } },
                  { key: "branch", label: "Cabang", get: (a) => a.branch },
                ],
              }}
              rowKey={(a) => a.id}
              columns={[
                { header: "Guru", cell: (a) => <span className="font-medium">{a.teacher}</span> },
                { header: "Mapel", cell: (a) => a.subject },
                { header: "Kelas", cell: (a) => <Pill tone="primary">{a.className}</Pill> },
                { header: "JP/pekan", cell: (a) => a.sessionsPerWeek, className: "text-right" },
                { header: "Total beban guru", cell: (a) => {
                  const load = loadByTeacher.get(a.teacherId) ?? 0;
                  return <Pill tone={load > 24 ? "danger" : load > 18 ? "warning" : "success"}>{load} JP</Pill>;
                } },
                { header: "Cabang", cell: (a) => <span className="text-xs text-muted-foreground">{a.branch}</span> },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="schedule" className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={scheduleClass} onValueChange={setScheduleClass}>
              <SelectTrigger className="w-[160px] h-9"><SelectValue /></SelectTrigger>
              <SelectContent>{classOptions.map((c) => <SelectItem key={c} value={c}>Kelas {c}</SelectItem>)}</SelectContent>
            </Select>
            {canManage && <Button size="sm" variant="outline" onClick={regenerate}><RefreshCw className="h-4 w-4 mr-1" />Susun otomatis</Button>}
            {branch === "all" && <span className="text-xs text-muted-foreground">Menampilkan semua cabang — pilih cabang di header untuk jadwal satu cabang.</span>}
          </div>
          {unscheduled.length > 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 rounded-lg px-3 py-2">
              Belum terjadwal: {unscheduled.map((u) => `${u.a.subject} ${u.a.className} (${u.missing} JP)`).join(", ")}
            </p>
          )}
          <Section title={<span className="flex items-center gap-2"><CalendarRange className="h-4 w-4" />Jadwal pelajaran kelas {scheduleClass}</span>}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="px-3 py-2 text-left font-semibold w-28">Jam</th>
                    {DAYS.map((d) => <th key={d} className="px-3 py-2 text-left font-semibold min-w-[130px]">{d}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {PERIODS.map((p) => (
                    <tr key={p.no} className="border-b last:border-0">
                      <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">JP {p.no}<br /><span className="text-[10px]">{p.time}</span></td>
                      {DAYS.map((d) => {
                        const slot = schedule.find((s) => s.className === scheduleClass && s.day === d && s.period === p.no);
                        const clash = slot && conflicts.has(`${slot.teacher}|${d}|${p.no}`);
                        return (
                          <td key={d} className="px-2 py-1.5">
                            {slot ? (
                              <div className={cn("rounded-lg px-2 py-1.5 border", clash ? "bg-red-50 border-red-300" : "bg-primary/5 border-primary/20")}>
                                <p className="font-semibold text-foreground">{slot.subject}</p>
                                <p className="text-[10px] text-muted-foreground truncate">{slot.teacher}</p>
                              </div>
                            ) : <span className="text-muted-foreground/40">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </TabsContent>

        <TabsContent value="attendance" className="mt-4">
          <Section
            title={`Absensi guru · ${fmtDate(attDate, "EEEE, d MMM yyyy")}`}
            description="Alpha mengurangi honorarium sesuai tarif per JP"
            actions={<Input type="date" className="h-9 w-[160px]" value={attDate} max={today()} onChange={(e) => setAttDate(e.target.value)} />}
          >
            <DataTable
              rows={teachers}
              unit="guru"
              filter={{
                search: (t) => `${t.name} ${t.nip}`,
                searchPlaceholder: "Cari guru / NIP...",
                filters: [
                  { key: "status", label: "Status hari ini", get: (t) => todayAtt.find((a) => a.teacherId === t.id)?.status ?? "Belum diisi" },
                  { key: "position", label: "Jabatan", get: (t) => t.position },
                  { key: "employment", label: "Kepegawaian", get: (t) => t.employment },
                  { key: "branch", label: "Cabang", get: (t) => t.branch },
                ],
              }}
              rowKey={(t) => t.id}
              columns={[
                { header: "Guru", cell: (t) => <div><p className="font-medium">{t.name}</p><p className="text-[10px] text-muted-foreground">{t.position}</p></div> },
                { header: "Jam masuk", cell: (t) => <span className="text-xs">{todayAtt.find((a) => a.teacherId === t.id)?.checkIn ?? "-"}</span> },
                { header: "Status", cell: (t) => {
                  const rec = todayAtt.find((a) => a.teacherId === t.id);
                  return canManage ? (
                    <div className="flex flex-wrap gap-1">
                      {ATT_STATUSES.map((s) => (
                        <button key={s} onClick={() => setAtt(t.id, s)}
                          className={cn("px-2 py-0.5 rounded-full text-[10px] border transition-colors", rec?.status === s ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted")}>
                          {s}
                        </button>
                      ))}
                    </div>
                  ) : rec ? <Pill tone={attTone[rec.status]}>{rec.status}</Pill> : <Pill>Belum diisi</Pill>;
                } },
              ]}
            />
          </Section>
        </TabsContent>
      </Tabs>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Tambah penugasan mengajar</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label>Guru</Label>
              <Select value={assignForm.teacherId} onValueChange={(v) => setAssignForm((f) => ({ ...f, teacherId: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih guru" /></SelectTrigger>
                <SelectContent>{teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name} ({loadByTeacher.get(t.id) ?? 0} JP)</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Mapel</Label>
              <Select value={assignForm.subject} onValueChange={(v) => setAssignForm((f) => ({ ...f, subject: v }))}>
                <SelectTrigger><SelectValue placeholder="Mapel" /></SelectTrigger>
                <SelectContent>{SUBJECTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Kelas</Label>
              <Select value={assignForm.className} onValueChange={(v) => setAssignForm((f) => ({ ...f, className: v }))}>
                <SelectTrigger><SelectValue placeholder="Kelas" /></SelectTrigger>
                <SelectContent>{CLASSES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>JP per pekan</Label><Input type="number" min={1} max={10} value={assignForm.sessionsPerWeek} onChange={(e) => setAssignForm((f) => ({ ...f, sessionsPerWeek: e.target.value }))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Batal</Button>
            <Button onClick={addAssignment}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default Teachers;
