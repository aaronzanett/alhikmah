import { useMemo, useState } from "react";
import { notifyGuardians } from "@/lib/notify";
import { Ambulance, BedDouble, HeartPulse, Plus, Stethoscope, Thermometer } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DataTable, MiniStat, PageShell, Pill, Section, type Tone } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth, usePermissions } from "@/contexts/AuthContext";
import { newId, useStore } from "@/lib/store";
import { dayOffset, fmtDate, today } from "@/lib/dates";
import { clinicCoverFor, clinicStore, type ClinicDisposition, type ClinicVisit } from "@/data/clinicData";
import { studentStore } from "@/data/studentStore";

const DISPOSITIONS: ClinicDisposition[] = ["Rawat Jalan", "Istirahat di Asrama", "Rawat di Klinik", "Rujuk RS"];
const dispTone: Record<ClinicDisposition, Tone> = { "Rawat Jalan": "success", "Istirahat di Asrama": "warning", "Rawat di Klinik": "info", "Rujuk RS": "danger" };

const empty = { nis: "", complaint: "", temperature: "", diagnosis: "", treatment: "", medicine: "", disposition: "Rawat Jalan" as ClinicDisposition, restDays: "0", notify: true };

const Clinic = () => {
  const { scope } = useBranch();
  const { user } = useAuth();
  const { can } = usePermissions();
  const canManage = can("clinic.manage");
  const visits = scope(useStore(clinicStore), (v) => v.branch);
  const students = scope(useStore(studentStore), (s) => s.branch).filter((s) => s.status === "Aktif");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const sickToday = useMemo(() => {
    const names = [...new Set(visits.map((v) => v.student))];
    return names.map((n) => clinicCoverFor(visits, n, today())).filter((v): v is ClinicVisit => !!v);
  }, [visits]);

  const rows = [...visits]
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  const save = () => {
    const s = students.find((x) => x.nis === form.nis);
    if (!s || !form.complaint.trim()) return toast.error("Pilih santri dan isi keluhan");
    const now = new Date();
    const visit: ClinicVisit = {
      id: newId("KLN"), date: today(), time: now.toTimeString().slice(0, 5), nis: s.nis, student: s.name, branch: s.branch,
      complaint: form.complaint, temperature: form.temperature, diagnosis: form.diagnosis, treatment: form.treatment, medicine: form.medicine,
      disposition: form.disposition, restDays: Math.max(0, Number(form.restDays) || 0), handledBy: user?.name ?? "-", guardianNotified: form.notify,
    };
    clinicStore.set((prev) => [visit, ...prev]);
    if (visit.guardianNotified) void notifyGuardians([{ trigger: "clinic_visit", nis: s.nis, ref: visit.id, vars: { diagnosa: visit.diagnosis || visit.complaint, tindakan: visit.treatment || visit.disposition } }]);
    toast.success("Kunjungan klinik dicatat", {
      description: visit.restDays > 0 ? `${s.name} otomatis tercatat "Sakit" di absensi selama ${visit.restDays} hari.` : undefined,
    });
    setOpen(false);
    setForm(empty);
  };

  return (
    <PageShell
      title="Klinik / Health Clinic"
      subtitle="Catatan kesehatan santri — istirahat sakit otomatis tercatat di absensi"
      actions={canManage && <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Kunjungan Baru</Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={Stethoscope} label="Kunjungan hari ini" value={visits.filter((v) => v.date === today()).length} />
        <MiniStat icon={BedDouble} label="Sedang istirahat sakit" value={sickToday.length} tone="warning" />
        <MiniStat icon={Ambulance} label="Rujukan RS (30 hari)" value={visits.filter((v) => v.disposition === "Rujuk RS" && v.date >= dayOffset(-30)).length} tone="danger" />
        <MiniStat icon={HeartPulse} label="Kunjungan 30 hari" value={visits.filter((v) => v.date >= dayOffset(-30)).length} tone="info" />
      </div>

      {sickToday.length > 0 && (
        <Section title="Santri sakit hari ini" description="Status ini dipakai oleh halaman Absensi (Kelas, Asrama, Shalat)" actions={<Button asChild size="sm" variant="outline"><Link to="/attendance">Lihat absensi</Link></Button>}>
          <div className="p-4 flex flex-wrap gap-2">
            {sickToday.map((v) => (
              <div key={v.id} className="flex items-center gap-2 rounded-lg border bg-amber-50 dark:bg-amber-950/20 px-3 py-2">
                <Thermometer className="h-4 w-4 text-amber-600" />
                <div className="text-xs">
                  <p className="font-semibold">{v.student}</p>
                  <p className="text-muted-foreground">{v.diagnosis} · s/d {fmtDate(dayOffset(v.restDays - 1, new Date(`${v.date}T00:00:00`)), "d MMM")}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Riwayat kunjungan" description="Data kesehatan adalah data pribadi spesifik (UU PDP Pasal 4) — akses dibatasi untuk tim klinik & musyrif">
        <DataTable
          unit="kunjungan"
          filter={{
            search: (v) => `${v.student} ${v.diagnosis} ${v.complaint} ${v.medicine}`,
            searchPlaceholder: "Cari santri / keluhan / diagnosa / obat...",
            filters: [
              { key: "disposition", label: "Disposisi", get: (v) => v.disposition },
              { key: "rest", label: "Istirahat", get: (v) => (v.restDays > 0 ? "Dengan istirahat sakit" : "Tanpa istirahat") },
              { key: "handledBy", label: "Petugas", get: (v) => v.handledBy },
              { key: "notified", label: "Wali", get: (v) => (v.guardianNotified ? "Sudah diberitahu" : "Belum diberitahu") },
              { key: "branch", label: "Cabang", get: (v) => v.branch },
            ],
            dateRange: { get: (v) => v.date },
          }}
          rows={rows}
          rowKey={(v) => v.id}
          columns={[
            { header: "Waktu", cell: (v) => <span className="text-xs whitespace-nowrap">{fmtDate(v.date, "d MMM")} · {v.time}</span> },
            { header: "Santri", cell: (v) => <span className="font-medium">{v.student}</span> },
            { header: "Keluhan / Diagnosa", cell: (v) => <div className="max-w-[260px]"><p className="text-xs">{v.complaint}</p><p className="text-[11px] text-muted-foreground">{v.diagnosis}{v.temperature && ` · ${v.temperature}°C`}</p></div> },
            { header: "Tindakan & obat", cell: (v) => <div className="text-xs max-w-[220px]"><p>{v.treatment}</p><p className="text-muted-foreground">{v.medicine}</p></div> },
            { header: "Disposisi", cell: (v) => <div className="space-y-0.5"><Pill tone={dispTone[v.disposition]}>{v.disposition}</Pill>{v.restDays > 0 && <p className="text-[10px] text-muted-foreground">Istirahat {v.restDays} hari</p>}</div> },
            { header: "Petugas", cell: (v) => <span className="text-xs text-muted-foreground whitespace-nowrap">{v.handledBy}</span> },
            { header: "Wali", cell: (v) => v.guardianNotified ? <Pill tone="success">Diberitahu</Pill> : <Pill>-</Pill> },
          ]}
        />
      </Section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Kunjungan klinik baru</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label>Santri</Label>
              <Select value={form.nis} onValueChange={(v) => setForm((f) => ({ ...f, nis: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih santri" /></SelectTrigger>
                <SelectContent>{students.map((s) => <SelectItem key={s.nis} value={s.nis}>{s.name} · {s.room}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5"><Label>Keluhan</Label><Textarea rows={2} value={form.complaint} onChange={(e) => setForm((f) => ({ ...f, complaint: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Suhu (°C)</Label><Input inputMode="decimal" value={form.temperature} onChange={(e) => setForm((f) => ({ ...f, temperature: e.target.value }))} placeholder="36.5" /></div>
            <div className="space-y-1.5"><Label>Diagnosa</Label><Input value={form.diagnosis} onChange={(e) => setForm((f) => ({ ...f, diagnosis: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Tindakan</Label><Input value={form.treatment} onChange={(e) => setForm((f) => ({ ...f, treatment: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Obat</Label><Input value={form.medicine} onChange={(e) => setForm((f) => ({ ...f, medicine: e.target.value }))} /></div>
            <div className="space-y-1.5">
              <Label>Disposisi</Label>
              <Select value={form.disposition} onValueChange={(v) => setForm((f) => ({ ...f, disposition: v as ClinicDisposition, restDays: v === "Rawat Jalan" ? "0" : f.restDays === "0" ? "1" : f.restDays }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DISPOSITIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Hari istirahat</Label><Input type="number" min={0} value={form.restDays} onChange={(e) => setForm((f) => ({ ...f, restDays: e.target.value }))} /></div>
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <Checkbox checked={form.notify} onCheckedChange={(v) => setForm((f) => ({ ...f, notify: v === true }))} />
              Kirim notifikasi ke wali santri
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={save}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default Clinic;
