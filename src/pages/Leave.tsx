import { useEffect, useMemo, useState } from "react";
import { notifyGuardians } from "@/lib/notify";
import { AlarmClock, CheckCircle2, Clock, DoorOpen, Home, LogIn, LogOut, Plus, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DataTable, MiniStat, PageShell, Pill, Section } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth, usePermissions } from "@/contexts/AuthContext";
import { newId, useStore } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { fmtDateTime } from "@/lib/dates";
import { formatLateness, isOverdue, minutesLate } from "@/lib/pesantren";
import { leaveStore, leaveTone, type LeaveRequest, type LeaveType } from "@/data/leaveData";
import { violationStore, violationTypeStore } from "@/data/disciplineData";
import { studentStore } from "@/data/studentStore";


const TYPES: LeaveType[] = ["Pulang", "Keluar Sementara", "Berobat", "Kegiatan Luar"];

/** Re-render every minute so lateness counters stay current. */
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

const Leave = () => {
  const { scope } = useBranch();
  const { user } = useAuth();
  const { can } = usePermissions();
  const audit = useAudit();
  const canManage = can("leave.manage");
  const now = useNow();
  const leaves = scope(useStore(leaveStore), (l) => l.branch);
  const students = scope(useStore(studentStore), (s) => s.branch).filter((s) => s.status === "Aktif");

  const [decision, setDecision] = useState<{ leave: LeaveRequest; approve: boolean } | null>(null);
  const [note, setNote] = useState("");
  const [checkIn, setCheckIn] = useState<LeaveRequest | null>(null);
  const [recordViolation, setRecordViolation] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    nis: "", type: "Pulang" as LeaveType, reason: "", pickupBy: "",
    departAt: toLocalInput(new Date().toISOString()), expectedReturn: toLocalInput(new Date(Date.now() + 2 * 86400_000).toISOString()),
  });

  const overdue = useMemo(() => leaves.filter((l) => isOverdue(l, now)), [leaves, now]);
  // Each late return is reported to the guardian once (the server ignores a repeat for the same leave).
  const canManageLeave = can("leave.manage");
  const overdueKey = overdue.map((l) => l.id).join(",");
  useEffect(() => {
    if (!canManageLeave || !overdue.length) return;
    void notifyGuardians(overdue.map((l) => ({ trigger: "leave_late" as const, nis: l.nis, ref: l.id, link: "/portal/leave", vars: { batas_kembali: fmtDateTime(l.expectedReturn) } })));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the set of late leaves changes
  }, [overdueKey, canManageLeave]);
  const pending = leaves.filter((l) => l.status === "Menunggu");
  const out = leaves.filter((l) => l.status === "Keluar");
  const active = leaves.filter((l) => ["Menunggu", "Disetujui", "Keluar"].includes(l.status))
    .sort((a, b) => Number(isOverdue(b, now)) - Number(isOverdue(a, now)) || a.departAt.localeCompare(b.departAt));
  const history = leaves.filter((l) => ["Kembali", "Ditolak"].includes(l.status)).sort((a, b) => b.departAt.localeCompare(a.departAt));

  const update = (id: string, patch: Partial<LeaveRequest>, summary: string, before: Partial<LeaveRequest>) => {
    const target = leaves.find((l) => l.id === id);
    leaveStore.set((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    audit({ module: "Perizinan", action: patch.status === "Ditolak" ? "reject" : patch.status === "Disetujui" ? "approve" : "update", recordId: id, summary, before, after: patch, branch: target?.branch });
  };

  const decide = () => {
    if (!decision) return;
    const { leave, approve } = decision;
    if (!approve && !note.trim()) return toast.error("Alasan penolakan wajib diisi");
    update(leave.id, { status: approve ? "Disetujui" : "Ditolak", approvedBy: user?.name, decisionNote: note || undefined },
      `Izin ${leave.type} ${leave.student} ${approve ? "disetujui" : "ditolak"}`, { status: leave.status });
    void notifyGuardians([{ trigger: "leave_decision", nis: leave.nis, link: "/portal/leave", ref: `${leave.id}-${approve ? "ok" : "no"}`, vars: { jenis: leave.type, status: approve ? "disetujui" : "ditolak", musyrif: user?.name ?? "musyrif" } }]);
    toast.success(approve ? "Izin disetujui" : "Izin ditolak", { description: "Notifikasi masuk ke portal wali." });
    setDecision(null);
    setNote("");
  };

  const doCheckOut = (l: LeaveRequest) => {
    update(l.id, { status: "Keluar", checkedOutAt: new Date().toISOString() }, `${l.student} keluar pondok (${l.type})`, { status: l.status });
    toast.success(`${l.student} tercatat keluar`, { description: `Batas kembali ${fmtDateTime(l.expectedReturn)}` });
  };

  const doCheckIn = () => {
    if (!checkIn) return;
    const returnedAt = new Date().toISOString();
    const late = minutesLate({ ...checkIn, status: "Kembali", returnedAt }, now);
    update(checkIn.id, { status: "Kembali", returnedAt }, `${checkIn.student} kembali${late ? ` (terlambat ${formatLateness(late)})` : ""}`, { status: checkIn.status });
    if (late > 0 && recordViolation) {
      const v = violationTypeStore.get().find((x) => x.id === "V09");
      if (v) {
        violationStore.set((prev) => [{
          id: newId("PLG"), date: returnedAt.slice(0, 10), nis: checkIn.nis, student: checkIn.student, branch: checkIn.branch,
          violationId: v.id, violation: v.name, category: v.category, points: v.points,
          description: `Terlambat ${formatLateness(late)} dari izin ${checkIn.type} (${checkIn.id})`, reporter: user?.name ?? "-", status: "Aktif",
        }, ...prev]);
      }
    }
    toast.success(`${checkIn.student} sudah kembali`, { description: late ? `Terlambat ${formatLateness(late)}${recordViolation ? " · poin pelanggaran dicatat" : ""}` : "Tepat waktu" });
    setCheckIn(null);
  };

  const createRequest = () => {
    const s = students.find((x) => x.nis === form.nis);
    if (!s || !form.reason.trim()) return toast.error("Lengkapi santri dan alasan izin");
    const departAt = new Date(form.departAt).toISOString();
    const expectedReturn = new Date(form.expectedReturn).toISOString();
    if (expectedReturn <= departAt) return toast.error("Waktu kembali harus setelah waktu berangkat");
    const req: LeaveRequest = {
      id: newId("IZN"), nis: s.nis, student: s.name, branch: s.branch, room: s.room, type: form.type, reason: form.reason,
      pickupBy: form.pickupBy || "-", requestedBy: "Musyrif", departAt, expectedReturn, status: "Menunggu", createdAt: new Date().toISOString(),
    };
    leaveStore.set((prev) => [req, ...prev]);
    toast.success("Permohonan izin dibuat");
    setAddOpen(false);
  };

  const actions = (l: LeaveRequest) => {
    if (!canManage) return null;
    if (l.status === "Menunggu") return (
      <div className="flex gap-1.5">
        <Button size="sm" className="h-7 text-xs" onClick={() => setDecision({ leave: l, approve: true })}><CheckCircle2 className="h-3 w-3 mr-1" />Setujui</Button>
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setDecision({ leave: l, approve: false })}><XCircle className="h-3 w-3 mr-1" />Tolak</Button>
      </div>
    );
    if (l.status === "Disetujui") return <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => doCheckOut(l)}><LogOut className="h-3 w-3 mr-1" />Check-out</Button>;
    if (l.status === "Keluar") return <Button size="sm" variant={isOverdue(l, now) ? "destructive" : "outline"} className="h-7 text-xs" onClick={() => { setRecordViolation(true); setCheckIn(l); }}><LogIn className="h-3 w-3 mr-1" />Check-in</Button>;
    return null;
  };

  const columns = [
    { header: "Santri", cell: (l: LeaveRequest) => <div><p className="font-medium">{l.student}</p><p className="text-[10px] text-muted-foreground">{l.room}</p></div> },
    { header: "Jenis & alasan", cell: (l: LeaveRequest) => <div><Pill tone="muted">{l.type}</Pill><p className="text-[11px] text-muted-foreground mt-0.5 max-w-[220px] truncate">{l.reason}</p></div> },
    { header: "Berangkat", cell: (l: LeaveRequest) => <span className="text-xs whitespace-nowrap">{fmtDateTime(l.checkedOutAt ?? l.departAt)}</span> },
    { header: "Batas kembali", cell: (l: LeaveRequest) => (
      <div className="text-xs whitespace-nowrap">
        <p>{fmtDateTime(l.expectedReturn)}</p>
        {isOverdue(l, now) && <p className="text-red-600 font-semibold">Terlambat {formatLateness(minutesLate(l, now))}</p>}
        {l.status === "Kembali" && l.returnedAt && <p className={minutesLate(l, now) ? "text-amber-600" : "text-green-600"}>Kembali {fmtDateTime(l.returnedAt)}</p>}
      </div>
    ) },
    { header: "Status", cell: (l: LeaveRequest) => <Pill tone={isOverdue(l, now) ? "danger" : leaveTone[l.status]}>{isOverdue(l, now) ? "Terlambat" : l.status}</Pill> },
    { header: "Penjemput", cell: (l: LeaveRequest) => <span className="text-xs text-muted-foreground">{l.pickupBy}</span> },
    { header: "Aksi", cell: actions },
  ];

  return (
    <PageShell
      title="Perizinan / Leave & Home Visits"
      subtitle="Permohonan izin, persetujuan musyrif, check-out/check-in, dan peringatan keterlambatan"
      actions={canManage && <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" /> Buat Izin</Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={Clock} label="Menunggu persetujuan" value={pending.length} tone="warning" />
        <MiniStat icon={DoorOpen} label="Sedang di luar pondok" value={out.length} tone="primary" />
        <MiniStat icon={AlarmClock} label="Terlambat kembali" value={overdue.length} tone={overdue.length ? "danger" : "success"} />
        <MiniStat icon={Home} label="Izin pulang bulan ini" value={leaves.filter((l) => l.type === "Pulang" && l.departAt.slice(0, 7) === now.toISOString().slice(0, 7)).length} tone="info" />
      </div>

      {overdue.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900 p-4 space-y-2" role="alert">
          <div className="flex items-center gap-2 text-red-800 dark:text-red-300">
            <AlarmClock className="h-4 w-4" />
            <p className="text-sm font-semibold">{overdue.length} santri belum kembali melewati batas waktu</p>
          </div>
          <ul className="text-xs text-red-700 dark:text-red-400 space-y-0.5">
            {overdue.map((l) => (
              <li key={l.id}>• {l.student} ({l.type}) — seharusnya kembali {fmtDateTime(l.expectedReturn)}, terlambat {formatLateness(minutesLate(l, now))}. Notifikasi otomatis terkirim ke wali.</li>
            ))}
          </ul>
        </div>
      )}

      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">Aktif ({active.length})</TabsTrigger>
          <TabsTrigger value="history">Riwayat</TabsTrigger>
        </TabsList>
        <TabsContent value="active" className="mt-4">
          <Section>
            <DataTable
              rows={active}
              rowKey={(l) => l.id}
              columns={columns}
              unit="izin"
              rowClassName={(l) => (isOverdue(l, now) ? "bg-red-50/60 dark:bg-red-950/10" : undefined)}
              filter={{
              search: (l) => `${l.student} ${l.reason} ${l.pickupBy}`,
              searchPlaceholder: "Cari santri / alasan / penjemput...",
              filters: [
                { key: "type", label: "Jenis", get: (l) => l.type },
                { key: "status", label: "Status", get: (l) => (isOverdue(l, now) ? "Terlambat" : l.status) },
                { key: "requestedBy", label: "Diajukan oleh", get: (l) => l.requestedBy },
                { key: "room", label: "Kamar", get: (l) => l.room },
                { key: "branch", label: "Cabang", get: (l) => l.branch },
              ],
              dateRange: { label: "Berangkat", get: (l) => l.departAt },
            }}
            />
          </Section>
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <Section>
            <DataTable
              rows={history}
              rowKey={(l) => l.id}
              columns={columns.filter((c) => c.header !== "Aksi")}
              unit="izin"
              filter={{
              search: (l) => `${l.student} ${l.reason} ${l.pickupBy}`,
              searchPlaceholder: "Cari santri / alasan / penjemput...",
              filters: [
                { key: "type", label: "Jenis", get: (l) => l.type },
                { key: "status", label: "Status", get: (l) => (l.status === "Kembali" && minutesLate(l, now) > 0 ? "Kembali terlambat" : l.status) },
                { key: "requestedBy", label: "Diajukan oleh", get: (l) => l.requestedBy },
                { key: "room", label: "Kamar", get: (l) => l.room },
                { key: "branch", label: "Cabang", get: (l) => l.branch },
              ],
              dateRange: { label: "Berangkat", get: (l) => l.departAt },
            }}
            />
          </Section>
        </TabsContent>
      </Tabs>

      <Dialog open={!!decision} onOpenChange={(o) => !o && setDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{decision?.approve ? "Setujui izin" : "Tolak izin"}</DialogTitle>
            <DialogDescription>{decision?.leave.student} · {decision?.leave.type} · {decision && fmtDateTime(decision.leave.departAt)} → {decision && fmtDateTime(decision.leave.expectedReturn)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>{decision?.approve ? "Catatan untuk wali (opsional)" : "Alasan penolakan"}</Label>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecision(null)}>Batal</Button>
            <Button variant={decision?.approve ? "default" : "destructive"} onClick={decide}>{decision?.approve ? "Setujui" : "Tolak"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!checkIn} onOpenChange={(o) => !o && setCheckIn(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Check-in kembali ke pondok</DialogTitle>
            <DialogDescription>{checkIn?.student} · batas kembali {checkIn && fmtDateTime(checkIn.expectedReturn)}</DialogDescription>
          </DialogHeader>
          {checkIn && isOverdue(checkIn, now) ? (
            <div className="space-y-3">
              <p className="text-sm text-red-600 font-medium">Terlambat {formatLateness(minutesLate(checkIn, now))}</p>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={recordViolation} onCheckedChange={(v) => setRecordViolation(v === true)} />
                Catat pelanggaran "Terlambat kembali dari izin" (+20 poin)
              </label>
            </div>
          ) : <p className="text-sm text-green-600">Kembali tepat waktu.</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckIn(null)}>Batal</Button>
            <Button onClick={doCheckIn}>Konfirmasi kembali</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Buat permohonan izin</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label>Santri</Label>
              <Select value={form.nis} onValueChange={(v) => setForm((f) => ({ ...f, nis: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih santri" /></SelectTrigger>
                <SelectContent>{students.map((s) => <SelectItem key={s.nis} value={s.nis}>{s.name} · {s.room}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Jenis izin</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as LeaveType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Penjemput</Label>
              <Input value={form.pickupBy} onChange={(e) => setForm((f) => ({ ...f, pickupBy: e.target.value }))} placeholder="Ayah / Ibu / -" />
            </div>
            <div className="space-y-1.5">
              <Label>Berangkat</Label>
              <Input type="datetime-local" value={form.departAt} onChange={(e) => setForm((f) => ({ ...f, departAt: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Batas kembali</Label>
              <Input type="datetime-local" value={form.expectedReturn} onChange={(e) => setForm((f) => ({ ...f, expectedReturn: e.target.value }))} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Alasan</Label>
              <Textarea rows={2} value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Batal</Button>
            <Button onClick={createRequest}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default Leave;
