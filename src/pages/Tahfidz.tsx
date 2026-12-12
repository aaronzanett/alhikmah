import { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, CalendarCheck, Plus, Target, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DataList, DataTable, MiniStat, PageShell, Pill, ProgressBar, Section } from "@/components/kit";
import { JuzGrid, JuzLegend } from "@/components/tahfidz/TahfidzWidgets";
import { gradeTone } from "@/components/tahfidz/gradeTone";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions, useAuth } from "@/contexts/AuthContext";
import { useStore, newId } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { dayOffset, fmtDate, today } from "@/lib/dates";
import { ayatCount, tahfidzProgress, type TahfidzGrade, type TahfidzLog, type TahfidzType } from "@/lib/pesantren";
import { SURAHS, JUZ_LIST } from "@/data/quran";
import { tahfidzLogStore, tahfidzTargetStore } from "@/data/tahfidzData";
import { studentStore } from "@/data/studentStore";

const GRADES: TahfidzGrade[] = ["Mumtaz", "Jayyid Jiddan", "Jayyid", "Maqbul", "Ulang"];

/** Surahs that can appear in a juz: start in it, or start earlier and run into it (e.g. Al-Baqarah in juz 2). */
function surahsForJuz(juz: number) {
  return SURAHS.filter((s, i) => s.juz <= juz && (SURAHS[i + 1]?.juz ?? 31) >= juz);
}

const emptyForm = { nis: "", type: "Setoran" as TahfidzType, juz: "30", surah: "", fromAyah: "1", toAyah: "5", grade: "Jayyid" as TahfidzGrade, note: "" };

const Tahfidz = () => {
  const { scope } = useBranch();
  const { can } = usePermissions();
  const { user } = useAuth();
  const audit = useAudit();
  const canManage = can("tahfidz.manage");
  const logs = scope(useStore(tahfidzLogStore), (l) => l.branch);
  const targets = useStore(tahfidzTargetStore);
  const students = scope(useStore(studentStore), (s) => s.branch).filter((s) => s.status === "Aktif");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [detailNis, setDetailNis] = useState<string | null>(null);

  const weekAgo = dayOffset(-7);

  const perStudent = useMemo(() => students.map((s) => {
    const t = targets.find((x) => x.nis === s.nis);
    const own = logs.filter((l) => l.nis === s.nis);
    const p = tahfidzProgress(own, t?.completedJuz ?? [], t?.targetJuz ?? 0);
    const last = p.lastSetoran?.date;
    const stale = !last || last < dayOffset(-3);
    return { s, t, p, needsAttention: stale || p.repeatCount >= 2 };
  }), [students, targets, logs]);

  const stats = {
    todaySetoran: logs.filter((l) => l.date === today() && l.type === "Setoran").length,
    weekAyat: logs.filter((l) => l.date >= weekAgo && l.type === "Setoran" && l.grade !== "Ulang").reduce((s, l) => s + ayatCount(l), 0),
    onTrack: perStudent.filter((x) => x.p.percentOfTarget >= 50).length,
    attention: perStudent.filter((x) => x.needsAttention).length,
  };

  const surahOptions = surahsForJuz(Number(form.juz));
  const selectedSurah = SURAHS.find((s) => s.name === form.surah);

  const save = () => {
    const student = students.find((s) => s.nis === form.nis);
    if (!student || !selectedSurah) return toast.error("Lengkapi santri dan surah");
    const from = Number(form.fromAyah), to = Number(form.toAyah);
    if (!(from >= 1 && to >= from && to <= selectedSurah.ayat)) return toast.error(`Rentang ayat tidak valid (1–${selectedSurah.ayat})`);
    const t = targets.find((x) => x.nis === student.nis);
    const entry: TahfidzLog = {
      id: newId("THF"), date: today(), nis: student.nis, student: student.name, branch: student.branch, type: form.type,
      juz: Number(form.juz), surah: selectedSurah.name, fromAyah: from, toAyah: to, grade: form.grade,
      ustadz: t?.ustadz ?? user?.name ?? "-", note: form.note || undefined,
    };
    tahfidzLogStore.set((prev) => [entry, ...prev]);
    audit({ module: "Tahfidz", action: "create", recordId: entry.id, summary: `${entry.type} ${student.name}: ${entry.surah} ${from}–${to} (${entry.grade})`, after: { ...entry }, branch: student.branch });
    toast.success("Setoran dicatat", { description: "Wali santri akan melihatnya di portal." });
    setOpen(false);
    setForm(emptyForm);
  };

  const markJuzComplete = (nis: string, juz: number) => {
    tahfidzTargetStore.set((prev) => prev.map((t) => t.nis === nis && !t.completedJuz.includes(juz)
      ? { ...t, completedJuz: [...t.completedJuz, juz], currentJuz: Math.max(1, juz - 1) } : t));
    toast.success(`Juz ${juz} ditandai selesai (lulus ujian juz)`);
  };

  const detail = perStudent.find((x) => x.s.nis === detailNis);

  return (
    <PageShell
      title="Tahfidz Al-Qur'an"
      subtitle="Setoran hafalan harian, murajaah, dan progres target per santri"
      actions={canManage && <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Catat Setoran</Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={CalendarCheck} label="Setoran hari ini" value={stats.todaySetoran} />
        <MiniStat icon={BookOpen} label="Ayat baru 7 hari terakhir" value={stats.weekAyat.toLocaleString("id-ID")} tone="info" />
        <MiniStat icon={Target} label="Santri ≥ 50% target" value={`${stats.onTrack}/${perStudent.length}`} tone="success" />
        <MiniStat icon={AlertTriangle} label="Perlu perhatian" hint="Tanpa setoran ≥3 hari / sering mengulang" value={stats.attention} tone="warning" />
      </div>

      <Tabs defaultValue="progress">
        <TabsList>
          <TabsTrigger value="progress">Progres Santri</TabsTrigger>
          <TabsTrigger value="logs">Setoran & Murajaah</TabsTrigger>
        </TabsList>

        <TabsContent value="progress" className="mt-4">
          <DataList
            bare
            rows={perStudent}
            rowKey={(x) => x.s.nis}
            unit="santri"
            className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3"
            filter={{
              search: (x) => `${x.s.name} ${x.s.nis}`,
              searchPlaceholder: "Cari santri / NIS...",
              filters: [
                { key: "class", label: "Kelas", get: (x) => x.s.class },
                { key: "halaqah", label: "Halaqah", get: (x) => x.t?.halaqah },
                { key: "ustadz", label: "Ustadz", get: (x) => x.t?.ustadz },
                { key: "status", label: "Status", get: (x) => (x.needsAttention ? "Perlu perhatian" : "Lancar") },
                { key: "target", label: "Capaian", get: (x) => (x.p.percentOfTarget >= 100 ? "Target tercapai" : x.p.percentOfTarget >= 50 ? "≥ 50%" : "< 50%") },
                { key: "branch", label: "Cabang", get: (x) => x.s.branch },
              ],
            }}
            render={({ s, t, p, needsAttention }) => (
              <button
                onClick={() => setDetailNis(s.nis)}
                className="w-full h-full text-left bg-card border rounded-xl p-4 space-y-3 hover:shadow-card-hover transition-shadow focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{s.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{s.class} · {t?.halaqah ?? "-"}</p>
                  </div>
                  {needsAttention ? <Pill tone="warning">Perhatian</Pill> : <Pill tone="success">Lancar</Pill>}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{p.completedJuz.length} dari {p.targetJuz} juz</span>
                  <span className="font-semibold">{p.percentOfTarget}%</span>
                </div>
                <ProgressBar value={p.percentOfTarget} tone={p.percentOfTarget >= 50 ? "success" : "warning"} />
                <JuzGrid completed={p.completedJuz} current={t?.currentJuz} size="sm" />
                <p className="text-[10px] text-muted-foreground">
                  Setoran terakhir: {p.lastSetoran ? `${fmtDate(p.lastSetoran.date, "d MMM")} · ${p.lastSetoran.surah}` : "belum ada"}
                </p>
              </button>
            )}
          />
        </TabsContent>

        <TabsContent value="logs" className="mt-4">
          <Section title="Log Hafalan">
            <DataTable
              rows={logs}
              rowKey={(l) => l.id}
              unit="catatan"
              filter={{
                search: (l) => `${l.student} ${l.surah}`,
                searchPlaceholder: "Cari santri / surah...",
                filters: [
                  { key: "type", label: "Jenis", get: (l) => l.type },
                  { key: "juz", label: "Juz", get: (l) => String(l.juz) },
                  { key: "grade", label: "Nilai", get: (l) => l.grade },
                  { key: "ustadz", label: "Ustadz", get: (l) => l.ustadz },
                  { key: "branch", label: "Cabang", get: (l) => l.branch },
                ],
                dateRange: { get: (l) => l.date },
              }}
              columns={[
                { header: "Tanggal", cell: (l) => <span className="text-xs whitespace-nowrap">{fmtDate(l.date, "d MMM")}</span> },
                { header: "Santri", cell: (l) => <span className="font-medium">{l.student}</span> },
                { header: "Jenis", cell: (l) => <Pill tone={l.type === "Setoran" ? "primary" : "info"}>{l.type}</Pill> },
                { header: "Hafalan", cell: (l) => <span className="text-xs whitespace-nowrap">Juz {l.juz} · {l.surah} {l.fromAyah}–{l.toAyah}</span> },
                { header: "Ayat", cell: (l) => ayatCount(l), className: "text-right" },
                { header: "Nilai", cell: (l) => <Pill tone={gradeTone[l.grade]}>{l.grade}</Pill> },
                { header: "Ustadz", cell: (l) => <span className="text-xs text-muted-foreground whitespace-nowrap">{l.ustadz}</span> },
              ]}
            />
          </Section>
        </TabsContent>
      </Tabs>

      {/* Add setoran */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Catat Setoran / Murajaah</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label>Santri</Label>
              <Select value={form.nis} onValueChange={(v) => {
                const t = targets.find((x) => x.nis === v);
                setForm((f) => ({ ...f, nis: v, juz: String(t?.currentJuz ?? 30), surah: "" }));
              }}>
                <SelectTrigger><SelectValue placeholder="Pilih santri" /></SelectTrigger>
                <SelectContent>
                  {students.map((s) => <SelectItem key={s.nis} value={s.nis}>{s.name} · {s.class}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Jenis</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as TahfidzType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Setoran">Setoran (hafalan baru)</SelectItem>
                  <SelectItem value="Murajaah">Murajaah (mengulang)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Juz</Label>
              <Select value={form.juz} onValueChange={(v) => setForm((f) => ({ ...f, juz: v, surah: "" }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{JUZ_LIST.map((j) => <SelectItem key={j} value={String(j)}>Juz {j}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Surah</Label>
              <Select value={form.surah} onValueChange={(v) => setForm((f) => ({ ...f, surah: v, fromAyah: "1", toAyah: String(Math.min(5, SURAHS.find((s) => s.name === v)?.ayat ?? 5)) }))}>
                <SelectTrigger><SelectValue placeholder="Pilih surah" /></SelectTrigger>
                <SelectContent>{surahOptions.map((s) => <SelectItem key={s.no} value={s.name}>{s.no}. {s.name} ({s.ayat} ayat)</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Dari ayat</Label>
              <Input type="number" min={1} max={selectedSurah?.ayat} value={form.fromAyah} onChange={(e) => setForm((f) => ({ ...f, fromAyah: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Sampai ayat</Label>
              <Input type="number" min={1} max={selectedSurah?.ayat} value={form.toAyah} onChange={(e) => setForm((f) => ({ ...f, toAyah: e.target.value }))} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Penilaian</Label>
              <div className="flex flex-wrap gap-1.5">
                {GRADES.map((g) => (
                  <button key={g} type="button" onClick={() => setForm((f) => ({ ...f, grade: g }))}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${form.grade === g ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"}`}>
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Catatan (opsional)</Label>
              <Textarea rows={2} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Misal: makhraj huruf ha' perlu diperbaiki" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Student detail */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetailNis(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> {detail?.s.name ?? "Detail santri"}</DialogTitle></DialogHeader>
          {detail && (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <Pill tone="primary">{detail.t?.halaqah}</Pill>
                  <Pill>{detail.t?.ustadz}</Pill>
                  <Pill tone="info">Target {detail.p.targetJuz} juz</Pill>
                  <Pill tone="success">{detail.p.newAyat} ayat baru</Pill>
                </div>
                <JuzGrid completed={detail.p.completedJuz} current={detail.t?.currentJuz} />
                <JuzLegend />
                {canManage && detail.t && !detail.p.completedJuz.includes(detail.t.currentJuz) && (
                  <Button size="sm" variant="outline" onClick={() => markJuzComplete(detail.s.nis, detail.t!.currentJuz)}>
                    Tandai Juz {detail.t.currentJuz} lulus ujian
                  </Button>
                )}
                <DataTable
                  rows={logs.filter((l) => l.nis === detail.s.nis)}
                  unit="catatan"
                  filter={{
                    search: (l) => l.surah,
                    searchPlaceholder: "Cari surah...",
                    filters: [
                      { key: "type", label: "Jenis", get: (l) => l.type },
                      { key: "grade", label: "Nilai", get: (l) => l.grade },
                    ],
                    dateRange: { get: (l) => l.date },
                  }}
                  rowKey={(l) => l.id}
                  columns={[
                    { header: "Tanggal", cell: (l) => fmtDate(l.date, "d MMM") },
                    { header: "Jenis", cell: (l) => l.type },
                    { header: "Hafalan", cell: (l) => `${l.surah} ${l.fromAyah}–${l.toAyah}` },
                    { header: "Nilai", cell: (l) => <Pill tone={gradeTone[l.grade]}>{l.grade}</Pill> },
                  ]}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default Tahfidz;
