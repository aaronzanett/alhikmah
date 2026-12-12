import { useState } from "react";
import { motion } from "framer-motion";
import { AlarmClock, CalendarDays, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DataList, Pill, Section } from "@/components/kit";
import { useChild } from "@/hooks/use-child";
import { newId, useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/dates";
import { formatLateness, isOverdue, minutesLate } from "@/lib/pesantren";
import { leaveStore, leaveTone, type LeaveRequest, type LeaveType } from "@/data/leaveData";

const toLocal = (ms: number) => {
  const d = new Date(ms);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

const PortalLeave = () => {
  const { child, nis, guardianName } = useChild();
  const leaves = useStore(leaveStore).filter((l) => l.nis === nis).sort((a, b) => b.departAt.localeCompare(a.departAt));
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ type: "Pulang" as LeaveType, reason: "", pickupBy: guardianName, departAt: toLocal(Date.now() + 86400_000), expectedReturn: toLocal(Date.now() + 3 * 86400_000) });
  const now = new Date();

  const submit = () => {
    if (!child) return;
    if (!form.reason.trim()) return toast.error("Alasan izin wajib diisi");
    const departAt = new Date(form.departAt).toISOString();
    const expectedReturn = new Date(form.expectedReturn).toISOString();
    if (expectedReturn <= departAt) return toast.error("Waktu kembali harus setelah waktu berangkat");
    const req: LeaveRequest = {
      id: newId("IZN"), nis: child.nis, student: child.name, branch: child.branch, room: child.room, type: form.type, reason: form.reason,
      pickupBy: form.pickupBy || "-", requestedBy: "Wali", departAt, expectedReturn, status: "Menunggu", createdAt: new Date().toISOString(),
    };
    leaveStore.set((prev) => [req, ...prev]);
    toast.success("Permohonan izin terkirim", { description: "Musyrif akan meninjau dan Anda akan menerima notifikasi." });
    setOpen(false);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-foreground">Perizinan & Kepulangan</h2>
        <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />Ajukan izin</Button>
      </div>

      {leaves.filter((l) => isOverdue(l, now)).map((l) => (
        <div key={l.id} className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm" role="alert">
          <AlarmClock className="h-5 w-5 text-red-600 shrink-0" />
          <p className="text-red-800">Ananda belum tercatat kembali ke pondok. Batas kembali {fmtDateTime(l.expectedReturn)} (terlambat {formatLateness(minutesLate(l, now))}). Mohon segera menghubungi musyrif.</p>
        </div>
      ))}

      <Section title="Riwayat izin">
        <DataList
          rows={leaves}
          unit="izin"
          filter={{
            search: (l) => `${l.reason} ${l.pickupBy}`,
            searchPlaceholder: "Cari alasan / penjemput...",
            filters: [
              { key: "type", label: "Jenis", get: (l) => l.type },
              { key: "status", label: "Status", get: (l) => (isOverdue(l, now) ? "Terlambat" : l.status) },
            ],
            dateRange: { label: "Berangkat", get: (l) => l.departAt },
          }}
          render={(l) => (
            <div key={l.id} className="px-5 py-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium">{l.type} · <span className="text-muted-foreground font-normal">{l.reason}</span></p>
                <Pill tone={isOverdue(l, now) ? "danger" : leaveTone[l.status]}>{isOverdue(l, now) ? "Terlambat" : l.status}</Pill>
              </div>
              <p className="text-[11px] text-muted-foreground flex items-center gap-1"><CalendarDays className="h-3 w-3" />{fmtDateTime(l.departAt)} → {fmtDateTime(l.expectedReturn)}</p>
              {l.decisionNote && <p className="text-[11px] text-muted-foreground">Catatan musyrif: {l.decisionNote}</p>}
              {l.returnedAt && <p className="text-[11px] text-green-700">Kembali {fmtDateTime(l.returnedAt)}</p>}
            </div>
          )}
        />
      </Section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Ajukan izin untuk {child?.name}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Jenis</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as LeaveType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(["Pulang", "Berobat", "Kegiatan Luar"] as LeaveType[]).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Penjemput</Label><Input value={form.pickupBy} onChange={(e) => setForm((f) => ({ ...f, pickupBy: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Dijemput</Label><Input type="datetime-local" value={form.departAt} onChange={(e) => setForm((f) => ({ ...f, departAt: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>Kembali ke pondok</Label><Input type="datetime-local" value={form.expectedReturn} onChange={(e) => setForm((f) => ({ ...f, expectedReturn: e.target.value }))} /></div>
            <div className="col-span-2 space-y-1.5"><Label>Alasan</Label><Textarea rows={3} value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button><Button onClick={submit}>Kirim permohonan</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default PortalLeave;
