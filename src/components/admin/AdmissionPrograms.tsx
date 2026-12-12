import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  AlertTriangle, CalendarClock, CalendarIcon, CalendarRange, CheckCircle2, ExternalLink, GraduationCap,
  Hourglass, Link2, Pencil, Plus, Settings2, Trash2, XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Calendar as CalendarWidget } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MiniStat } from "@/components/kit";
import { FieldError } from "@/components/forms/FormField";
import { AdmissionNotice } from "@/components/registration/ScheduleSection";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  daysBetween, getProgramAdmissions, inDays, programStateLabel, summarizeAdmissions, todayIso, waveState,
  type ProgramAdmission, type ProgramState, type WaveState, type WaveView,
} from "@/lib/admissions";
import { admissionModeLabels, normalizeProgram, programStore, type AdmissionMode, type ProgramItem } from "@/data/programsData";
import {
  feeConfigStore, formatDateDisplay, registrationFeeFor, registrationScheduleStore, type JadwalItem,
} from "@/data/registrationData";

// ─── Small building blocks ───
export function DatePickerField({ value, onChange, label, error, id }: { value: string; onChange: (v: string) => void; label: string; error?: string; id: string }) {
  const date = value ? new Date(value + "T00:00:00") : undefined;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground", error && "border-destructive/60")}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {date ? format(date, "dd MMM yyyy") : "Pilih tanggal"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <CalendarWidget
            mode="single"
            selected={date}
            defaultMonth={date}
            onSelect={(d) => { if (d) onChange(format(d, "yyyy-MM-dd")); }}
            initialFocus
            className="p-3 pointer-events-auto"
          />
        </PopoverContent>
      </Popover>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

const statePill: Record<ProgramState | WaveState, string> = {
  open: "bg-success/10 text-success",
  upcoming: "bg-warning/10 text-warning",
  ended: "bg-muted text-muted-foreground",
  closed: "bg-destructive/10 text-destructive",
  unscheduled: "bg-muted text-muted-foreground",
};
const barColor: Record<WaveState, string> = {
  open: "bg-success",
  upcoming: "bg-warning/70",
  ended: "bg-muted-foreground/35",
  closed: "bg-destructive/50",
};
const waveLabel: Record<WaveState, string> = { open: "Dibuka", upcoming: "Segera", ended: "Selesai", closed: "Ditutup" };

const shortDate = (iso: string) => (iso ? format(new Date(`${iso}T00:00:00`), "d MMM yy") : "-");

/** Horizontal timeline of a program's waves: registration periods as bars, test dates as ticks, today as a line. */
function WaveTimeline({ waves, today }: { waves: WaveView[]; today: string }) {
  const dated = waves.filter((w) => w.periodStart && w.periodEnd);
  if (dated.length === 0) return null;
  const start = dated.reduce((m, w) => (w.periodStart < m ? w.periodStart : m), dated[0].periodStart);
  const end = dated.reduce((m, w) => {
    const last = [w.periodEnd, w.testDate, w.resultDate].filter(Boolean).sort().pop()!;
    return last > m ? last : m;
  }, dated[0].periodEnd);
  const span = Math.max(1, daysBetween(start, end));
  const pct = (iso: string) => Math.min(100, Math.max(0, (daysBetween(start, iso) / span) * 100));
  const showToday = today >= start && today <= end;

  return (
    <div className="px-4 pb-2 pt-1 sm:px-6">
      <div className="relative" style={{ height: `${dated.length * 14 + 6}px` }} aria-hidden="true">
        <div className="absolute inset-x-0 top-0 bottom-0 rounded-md bg-muted/50" />
        {dated.map((w, i) => (
          <div key={w.id} className="absolute h-2.5" style={{ top: `${i * 14 + 4}px`, left: `${pct(w.periodStart)}%`, width: `${Math.max(1.5, pct(w.periodEnd) - pct(w.periodStart))}%` }}>
            <div className={cn("h-full rounded-full", barColor[w.state])} />
            {w.testDate && (
              <span className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 rounded bg-foreground/40" style={{ left: `${((pct(w.testDate) - pct(w.periodStart)) / Math.max(0.01, pct(w.periodEnd) - pct(w.periodStart))) * 100}%` }} />
            )}
          </div>
        ))}
        {showToday && (
          <div className="absolute -bottom-1 -top-1 w-0.5 rounded bg-primary" style={{ left: `${pct(today)}%` }}>
            <span className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-primary">Hari ini</span>
          </div>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
        <span>{shortDate(start)}</span>
        <span className="hidden sm:inline">Bilah = periode daftar · garis = tes seleksi</span>
        <span>{shortDate(end)}</span>
      </div>
    </div>
  );
}

// ─── Wave dialog with checks ───
type WaveDraft = JadwalItem;
type WaveErrors = Partial<Record<"wave" | "periodStart" | "periodEnd" | "testDate" | "resultDate", string>>;

function validateWave(w: WaveDraft): WaveErrors {
  const e: WaveErrors = {};
  if (!w.wave.trim()) e.wave = "Beri nama gelombang, misalnya Gelombang 1.";
  if (!w.periodStart) e.periodStart = "Pilih tanggal pendaftaran dibuka.";
  if (!w.periodEnd) e.periodEnd = "Pilih tanggal pendaftaran ditutup.";
  else if (w.periodStart && w.periodEnd < w.periodStart) e.periodEnd = "Tanggal tutup harus sesudah tanggal buka.";
  if (w.testDate && w.periodEnd && w.testDate < w.periodEnd) e.testDate = "Tes seleksi sebaiknya setelah pendaftaran ditutup.";
  if (w.resultDate && w.testDate && w.resultDate < w.testDate) e.resultDate = "Pengumuman harus setelah tes seleksi.";
  return e;
}

function WaveDialog({ draft, onChange, onClose, onSave, siblings, programClosed }: {
  draft: WaveDraft | null;
  onChange: (d: WaveDraft) => void;
  onClose: () => void;
  onSave: () => void;
  siblings: JadwalItem[];
  programClosed: boolean;
}) {
  const [attempted, setAttempted] = useState(false);
  if (!draft) return null;
  const errors = attempted ? validateWave(draft) : {};
  const overlap = draft.periodStart && draft.periodEnd
    ? siblings.find((s) => s.id !== draft.id && s.periodStart && s.periodEnd && s.periodStart <= draft.periodEnd && draft.periodStart <= s.periodEnd)
    : undefined;
  const today = todayIso();
  const state = waveState(draft, today, programClosed);
  const set = (patch: Partial<WaveDraft>) => onChange({ ...draft, ...patch });

  const save = () => {
    setAttempted(true);
    const e = validateWave(draft);
    if (Object.keys(e).length) {
      document.getElementById(`wave-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    setAttempted(false);
    onSave();
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) { setAttempted(false); onClose(); } }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{siblings.some((s) => s.id === draft.id) ? "Edit Gelombang" : "Tambah Gelombang"}</DialogTitle>
          <DialogDescription className="flex items-center gap-1.5">
            <GraduationCap className="h-4 w-4 text-primary" /> {draft.program}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="wave-wave" className="text-sm font-medium">Nama gelombang</label>
            <Input id="wave-wave" value={draft.wave} onChange={(e) => set({ wave: e.target.value })} placeholder="Gelombang 1" aria-invalid={errors.wave ? true : undefined} className={cn(errors.wave && "border-destructive/60")} />
            <FieldError id="wave-wave-error" message={errors.wave} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <DatePickerField id="wave-periodStart" label="Pendaftaran dibuka" value={draft.periodStart} onChange={(v) => set({ periodStart: v })} error={errors.periodStart} />
            <DatePickerField id="wave-periodEnd" label="Pendaftaran ditutup" value={draft.periodEnd} onChange={(v) => set({ periodEnd: v })} error={errors.periodEnd} />
            <DatePickerField id="wave-testDate" label="Tes seleksi" value={draft.testDate} onChange={(v) => set({ testDate: v })} error={errors.testDate} />
            <DatePickerField id="wave-resultDate" label="Pengumuman hasil" value={draft.resultDate} onChange={(v) => set({ resultDate: v })} error={errors.resultDate} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Status gelombang</label>
            <Select value={draft.status === "Tertutup" ? "Tertutup" : "Otomatis"} onValueChange={(v) => set({ status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Otomatis">Otomatis: buka & tutup sesuai tanggal</SelectItem>
                <SelectItem value="Tertutup">Ditutup: hentikan pendaftaran gelombang ini</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            Status hari ini:{" "}
            <span className={cn("ml-1 rounded-full px-2 py-0.5 font-semibold", statePill[state])}>{waveLabel[state]}</span>
            {programClosed && <span className="ml-1">karena program sedang ditutup sementara.</span>}
          </div>
          {overlap && (
            <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-xs text-foreground">
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-warning" />
              Periode ini beririsan dengan {overlap.wave} ({formatDateDisplay(overlap.periodStart)} – {formatDateDisplay(overlap.periodEnd)}). Pastikan memang disengaja.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setAttempted(false); onClose(); }}>Batal</Button>
          <Button onClick={save}>Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Program settings dialog ───
interface SettingsDraft { id: string; title: string; admission: AdmissionMode; quota: string; tuition: string; fee: string }

function SettingsDialog({ draft, onChange, onClose, onSave, perProgramFee }: {
  draft: SettingsDraft | null;
  onChange: (d: SettingsDraft) => void;
  onClose: () => void;
  onSave: () => void;
  perProgramFee: boolean;
}) {
  if (!draft) return null;
  const set = (patch: Partial<SettingsDraft>) => onChange({ ...draft, ...patch });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Settings2 className="h-5 w-5 text-primary" /> Pengaturan {draft.title}</DialogTitle>
          <DialogDescription>Berlaku khusus untuk program ini, tampil di halaman pendaftaran dan dipakai saat membuat tagihan SPP.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Status pendaftaran</label>
            <Select value={draft.admission} onValueChange={(v) => set({ admission: v as AdmissionMode })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="open">{admissionModeLabels.open}</SelectItem>
                <SelectItem value="closed">{admissionModeLabels.closed}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {draft.admission === "open" ? "Gelombang dibuka dan ditutup otomatis sesuai tanggalnya." : "Semua gelombang program ini tampil sebagai ditutup sampai dibuka kembali."}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="set-quota" className="text-sm font-medium">Kuota santri</label>
              <Input id="set-quota" inputMode="numeric" value={draft.quota} onChange={(e) => set({ quota: e.target.value.replace(/[^\d]/g, "") })} placeholder="Tanpa batas" />
            </div>
            <div className="space-y-2">
              <label htmlFor="set-tuition" className="text-sm font-medium">SPP bulanan</label>
              <Input id="set-tuition" value={draft.tuition} onChange={(e) => set({ tuition: e.target.value })} placeholder="Rp 1.500.000" />
            </div>
          </div>
          <div className="space-y-2">
            <label htmlFor="set-fee" className="text-sm font-medium">Biaya pendaftaran</label>
            <Input id="set-fee" value={draft.fee} onChange={(e) => set({ fee: e.target.value })} placeholder="Rp 350.000" disabled={!perProgramFee} />
            {!perProgramFee && <p className="text-xs text-muted-foreground">Aktifkan mode "Per Program" di tab Biaya untuk mengatur biaya pendaftaran per program.</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Batal</Button>
          <Button onClick={onSave}>Simpan pengaturan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main panel ───
export function AdmissionPrograms() {
  const programs = useStore(programStore);
  const schedule = useStore(registrationScheduleStore);
  const feeConfig = useStore(feeConfigStore);
  const today = todayIso();
  const admissions = useMemo(() => getProgramAdmissions(programs, schedule, today), [programs, schedule, today]);
  const real = admissions.filter((a) => !a.orphan);
  const orphans = admissions.filter((a) => a.orphan);
  const summary = summarizeAdmissions(admissions);

  const [waveDraft, setWaveDraft] = useState<WaveDraft | null>(null);
  const [settings, setSettings] = useState<SettingsDraft | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addId, setAddId] = useState("");
  const [removeTarget, setRemoveTarget] = useState<ProgramAdmission | null>(null);
  const [waveDelete, setWaveDelete] = useState<JadwalItem | null>(null);

  const candidates = programs.filter((p) => p.admission === "none" && p.status !== "Nonaktif").sort((a, b) => a.order - b.order);

  const patchProgram = (id: string, patch: Partial<ProgramItem>) =>
    programStore.set((prev) => prev.map((p) => (p.id === id ? normalizeProgram({ ...p, ...patch }) : p)));

  const newWave = (a: ProgramAdmission): WaveDraft => ({
    id: `J${Date.now()}`,
    programId: a.program?.id,
    program: a.title,
    wave: `Gelombang ${a.waves.length + 1}`,
    periodStart: "", periodEnd: "", testDate: "", resultDate: "",
    status: "Otomatis",
  });

  const saveWave = () => {
    if (!waveDraft) return;
    const exists = schedule.some((w) => w.id === waveDraft.id);
    registrationScheduleStore.set((prev) => (exists ? prev.map((w) => (w.id === waveDraft.id ? waveDraft : w)) : [...prev, waveDraft]));
    toast.success(exists ? "Gelombang diperbarui" : "Gelombang ditambahkan");
    setWaveDraft(null);
  };

  const toggleWaveClosed = (w: WaveView) => {
    const status = w.status === "Tertutup" ? "Otomatis" : "Tertutup";
    registrationScheduleStore.set((prev) => prev.map((x) => (x.id === w.id ? { ...x, status } : x)));
    toast.success(status === "Tertutup" ? `${w.wave} ditutup` : `${w.wave} kembali mengikuti jadwal`);
  };

  const openSettings = (a: ProgramAdmission) => {
    const p = a.program!;
    setSettings({
      id: p.id, title: p.title, admission: p.admission === "closed" ? "closed" : "open", quota: p.quota, tuition: p.tuition,
      fee: feeConfig.programFees[p.id] ?? feeConfig.programFees[p.title] ?? "",
    });
  };
  const saveSettings = () => {
    if (!settings) return;
    patchProgram(settings.id, { admission: settings.admission, quota: settings.quota, tuition: settings.tuition });
    if (feeConfig.mode === "per-program") {
      feeConfigStore.set((prev) => ({ ...prev, programFees: { ...prev.programFees, [settings.id]: settings.fee } }));
    }
    toast.success(`Pengaturan ${settings.title} disimpan`);
    setSettings(null);
  };

  const addProgram = () => {
    const p = programs.find((x) => x.id === addId);
    if (!p) return;
    patchProgram(p.id, { admission: "open" });
    setAddOpen(false);
    setAddId("");
    toast.success(`${p.title} kini menerima pendaftaran. Tambahkan gelombangnya.`);
    setWaveDraft({ id: `J${Date.now()}`, programId: p.id, program: p.title, wave: "Gelombang 1", periodStart: "", periodEnd: "", testDate: "", resultDate: "", status: "Otomatis" });
  };

  const removeProgram = () => {
    if (!removeTarget) return;
    const ids = new Set(removeTarget.waves.map((w) => w.id));
    registrationScheduleStore.set((prev) => prev.filter((w) => !ids.has(w.id)));
    if (removeTarget.program) patchProgram(removeTarget.program.id, { admission: "none" });
    toast.success(`${removeTarget.title} dikeluarkan dari pendaftaran`);
    setRemoveTarget(null);
  };

  const linkOrphan = (orphan: ProgramAdmission, programId: string) => {
    const p = programs.find((x) => x.id === programId);
    if (!p) return;
    const ids = new Set(orphan.waves.map((w) => w.id));
    registrationScheduleStore.set((prev) => prev.map((w) => (ids.has(w.id) ? { ...w, programId: p.id, program: p.title } : w)));
    if (p.admission === "none") patchProgram(p.id, { admission: "open" });
    toast.success(`Gelombang dihubungkan ke ${p.title}`);
  };

  const scrollTo = (id: string) => document.getElementById(`psb-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const activeWaveSiblings = waveDraft ? schedule.filter((w) => (w.programId ?? w.program) === (waveDraft.programId ?? waveDraft.program)) : [];
  const draftProgramClosed = waveDraft ? programs.find((p) => p.id === waveDraft.programId)?.admission === "closed" : false;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Status setiap program langsung dipakai di halaman Pendaftaran, formulir online, dan bagian Program di beranda.
          Gelombang dibuka dan ditutup otomatis sesuai tanggalnya.
        </p>
        <div className="flex shrink-0 gap-2">
          <Button asChild variant="outline" size="sm">
            <a href="/registration#schedule" target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-4 w-4" /> Lihat halaman</a>
          </Button>
          <Button size="sm" onClick={() => { setAddId(""); setAddOpen(true); }}>
            <Plus className="mr-1 h-4 w-4" /> Tambah Program
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat icon={CheckCircle2} tone="success" label="Dibuka sekarang" value={summary.open.length} hint={summary.closingSoonest?.current ? `Terdekat tutup ${inDays(summary.closingSoonest.current.days)}` : undefined} />
        <MiniStat icon={CalendarClock} tone="warning" label="Segera dibuka" value={real.filter((a) => a.state === "upcoming").length} hint={summary.openingNext?.next && summary.openingNext.state !== "open" ? `Berikutnya ${inDays(summary.openingNext.next.days)}` : undefined} />
        <MiniStat icon={XCircle} tone="muted" label="Ditutup / selesai" value={real.filter((a) => ["closed", "ended", "unscheduled"].includes(a.state)).length} />
        <MiniStat icon={CalendarRange} tone="primary" label="Gelombang terjadwal" value={schedule.length} />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pengumuman di halaman pendaftaran (otomatis)</p>
        </CardHeader>
        <CardContent className="[&>div]:mb-0">
          <AdmissionNotice summary={summary} onSelect={scrollTo} />
        </CardContent>
      </Card>

      {orphans.length > 0 && (
        <Card className="border-warning/40">
          <CardContent className="space-y-3 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Link2 className="h-4 w-4 text-warning" /> Gelombang belum terhubung ke program
            </p>
            <p className="text-xs text-muted-foreground">Nama program pada gelombang ini tidak ditemukan di Admin › Program (mungkin diganti namanya). Hubungkan agar tampil di halaman publik.</p>
            {orphans.map((o) => (
              <div key={o.id} className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm"><span className="font-medium">{o.title}</span> · {o.waves.length} gelombang</span>
                <Select onValueChange={(v) => linkOrphan(o, v)}>
                  <SelectTrigger className="h-9 sm:w-64"><SelectValue placeholder="Hubungkan ke program…" /></SelectTrigger>
                  <SelectContent>
                    {programs.filter((p) => p.status !== "Nonaktif").map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {real.length === 0 && (
        <Card className="p-8 text-center">
          <GraduationCap className="mx-auto mb-3 h-10 w-10 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">Belum ada program yang menerima pendaftaran. Klik "Tambah Program" untuk memulai.</p>
        </Card>
      )}

      {real.map((a) => {
        const p = a.program!;
        const fee = registrationFeeFor(feeConfig, p);
        const facts = [
          `${a.waves.length} gelombang`,
          p.quota && `Kuota ${p.quota}`,
          p.tuition && `SPP ${p.tuition}/bln`,
          fee !== null ? `Daftar ${fee}` : "Daftar gratis",
        ].filter(Boolean);
        const headline =
          a.state === "open" && a.current ? `${a.current.wave} ditutup ${formatDateDisplay(a.current.periodEnd)} · ${inDays(a.current.days)}`
            : a.state === "upcoming" && a.next ? `${a.next.wave} dibuka ${formatDateDisplay(a.next.periodStart)} · ${inDays(a.next.days)}`
              : a.state === "closed" ? "Ditutup sementara oleh panitia"
                : a.state === "unscheduled" ? "Belum ada gelombang" : "Semua gelombang selesai";
        return (
          <Card key={a.id} id={`psb-${a.id}`} className="scroll-mt-24 overflow-hidden">
            <div className="flex flex-col gap-3 border-b p-4 sm:p-5 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-foreground">{a.title}</h3>
                  <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", statePill[a.state])}>
                    {a.state === "open" && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                    {programStateLabel[a.state]}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-foreground/75">
                  {a.state === "open" ? <Hourglass className="h-3.5 w-3.5 text-success" /> : <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />}
                  {headline}
                </p>
                <p className="mt-1.5 text-xs text-muted-foreground">{facts.join(" · ")}</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Select value={p.admission === "closed" ? "closed" : "open"} onValueChange={(v) => { patchProgram(p.id, { admission: v as AdmissionMode }); toast.success(v === "closed" ? `Pendaftaran ${p.title} ditutup` : `Pendaftaran ${p.title} dibuka kembali`); }}>
                  <SelectTrigger className="h-9 w-[12.5rem]" aria-label={`Status pendaftaran ${p.title}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-success" /> {admissionModeLabels.open}</span></SelectItem>
                    <SelectItem value="closed"><span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-destructive" /> {admissionModeLabels.closed}</span></SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm" className="h-9" onClick={() => openSettings(a)}><Settings2 className="mr-1 h-4 w-4" /> Pengaturan</Button>
                <Button variant="outline" size="sm" className="h-9" onClick={() => setWaveDraft(newWave(a))}><Plus className="mr-1 h-4 w-4" /> Gelombang</Button>
                <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" onClick={() => setRemoveTarget(a)} aria-label={`Keluarkan ${p.title} dari pendaftaran`}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>

            {a.waves.length > 0 && <div className="pt-6"><WaveTimeline waves={a.waves} today={today} /></div>}

            {a.waves.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Belum ada gelombang. <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => setWaveDraft(newWave(a))}>Tambah gelombang pertama</button>
              </div>
            ) : (
              <ol className="divide-y">
                {a.waves.map((w) => (
                  <li key={w.id} className={cn("grid gap-3 px-4 py-3 transition-colors hover:bg-muted/30 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2.4fr)_auto] lg:items-center", (w.state === "ended" || w.state === "closed") && "text-muted-foreground")}>
                    <div className="flex items-center gap-2.5">
                      <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", barColor[w.state])} />
                      <span className="font-medium text-foreground">{w.wave}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", statePill[w.state])}>
                        {waveLabel[w.state]}{(w.state === "open" || w.state === "upcoming") && ` · ${inDays(w.days)}`}
                      </span>
                    </div>
                    <dl className="grid grid-cols-3 gap-3 text-xs">
                      <div><dt className="text-muted-foreground">Pendaftaran</dt><dd className="font-medium text-foreground/90">{shortDate(w.periodStart)} – {shortDate(w.periodEnd)}</dd></div>
                      <div><dt className="text-muted-foreground">Tes</dt><dd className="font-medium text-foreground/90">{shortDate(w.testDate)}</dd></div>
                      <div><dt className="text-muted-foreground">Pengumuman</dt><dd className="font-medium text-foreground/90">{shortDate(w.resultDate)}</dd></div>
                    </dl>
                    <div className="flex items-center justify-end gap-1">
                      {a.state !== "closed" && (w.status === "Tertutup" || w.state === "open" || w.state === "upcoming") && (
                        <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => toggleWaveClosed(w)}>
                          {w.status === "Tertutup" ? "Buka kembali" : "Tutup"}
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Edit ${w.wave}`} onClick={() => setWaveDraft({ ...w, status: w.status === "Tertutup" ? "Tertutup" : "Otomatis", programId: w.programId ?? p.id })}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" aria-label={`Hapus ${w.wave}`} onClick={() => setWaveDelete(w)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        );
      })}

      <WaveDialog
        draft={waveDraft}
        onChange={setWaveDraft}
        onClose={() => setWaveDraft(null)}
        onSave={saveWave}
        siblings={activeWaveSiblings}
        programClosed={draftProgramClosed}
      />
      <SettingsDialog draft={settings} onChange={setSettings} onClose={() => setSettings(null)} onSave={saveSettings} perProgramFee={feeConfig.mode === "per-program"} />

      {/* add program */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-primary" /> Buka pendaftaran program</DialogTitle>
            <DialogDescription>Pilih program dari Admin › Program. Setelah ditambahkan, atur gelombangnya.</DialogDescription>
          </DialogHeader>
          {candidates.length > 0 ? (
            <Select value={addId} onValueChange={setAddId}>
              <SelectTrigger><SelectValue placeholder="Pilih program" /></SelectTrigger>
              <SelectContent>
                {candidates.map((p) => <SelectItem key={p.id} value={p.id}>{p.title} <span className="text-muted-foreground">· {p.category}</span></SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">Semua program aktif sudah menerima pendaftaran.</p>
          )}
          <p className="text-xs text-muted-foreground">
            Program belum ada? Buat dulu di <Link to="/content/programs" className="font-medium text-primary hover:underline">Konten › Program</Link>.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Batal</Button>
            <Button onClick={addProgram} disabled={!addId}><Plus className="mr-1 h-4 w-4" /> Tambahkan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* remove program from PSB */}
      <Dialog open={!!removeTarget} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" /> Keluarkan dari pendaftaran?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {removeTarget?.title} tidak lagi tampil di halaman pendaftaran, dan {removeTarget?.waves.length ?? 0} gelombangnya dihapus. Programnya sendiri tetap ada di Admin › Program.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveTarget(null)}>Batal</Button>
            <Button variant="destructive" onClick={removeProgram}>Keluarkan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* delete wave */}
      <Dialog open={!!waveDelete} onOpenChange={(o) => !o && setWaveDelete(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-destructive" /> Hapus {waveDelete?.wave}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Gelombang ini hilang dari halaman pendaftaran dan formulir. Pendaftar yang sudah masuk tidak terhapus.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWaveDelete(null)}>Batal</Button>
            <Button variant="destructive" onClick={() => {
              const id = waveDelete?.id;
              registrationScheduleStore.set((prev) => prev.filter((w) => w.id !== id));
              setWaveDelete(null);
              toast.success("Gelombang dihapus");
            }}>Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

