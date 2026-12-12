import { useState } from "react";
import { CalendarDays, LogOut, Plus, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataList, DataTable, MiniStat, PageShell, Pill, Section, type Tone } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth, usePermissions } from "@/contexts/AuthContext";
import { newId, useStore } from "@/lib/store";
import { fmtDate, fmtDateTime, today } from "@/lib/dates";
import { visitBookingStore, visitScheduleStore, visitorLogStore, type VisitBooking, type VisitorLog } from "@/data/visitorData";
import { studentStore } from "@/data/studentStore";

const bookingTone: Record<VisitBooking["status"], Tone> = { Terjadwal: "info", Hadir: "success", Batal: "muted", "Tidak Hadir": "danger" };

const Visitors = () => {
  const { scope, branch } = useBranch();
  const { user } = useAuth();
  const { can } = usePermissions();
  const canManage = can("visitors.manage");
  const logs = scope(useStore(visitorLogStore), (l) => l.branch);
  const schedules = scope(useStore(visitScheduleStore), (s) => s.branch);
  const bookings = scope(useStore(visitBookingStore), (b) => b.branch);
  const students = scope(useStore(studentStore), (s) => s.branch).filter((s) => s.status === "Aktif");

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", idNumber: "", phone: "", relation: "Ayah", visiting: "", purpose: "Kunjungan keluarga" });

  const inside = logs.filter((l) => !l.checkOut);
  const upcoming = bookings.filter((b) => b.status === "Terjadwal").sort((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot));


  const checkIn = () => {
    if (!form.name.trim() || !form.visiting.trim()) return toast.error("Nama tamu dan yang dikunjungi wajib diisi");
    if (form.idNumber && form.idNumber.replace(/\D/g, "").length !== 16) return toast.error("NIK harus 16 digit");
    const target = students.find((s) => s.name === form.visiting);
    const entry: VisitorLog = {
      id: newId("TMU"), ...form, branch: target?.branch ?? (branch === "all" ? "Pusat" : branch),
      checkIn: new Date().toISOString(), checkOut: null, officer: user?.name ?? "-",
    };
    visitorLogStore.set((prev) => [entry, ...prev]);
    toast.success(`${form.name} check-in`);
    setOpen(false);
    setForm({ name: "", idNumber: "", phone: "", relation: "Ayah", visiting: "", purpose: "Kunjungan keluarga" });
  };

  const checkOut = (l: VisitorLog) => {
    visitorLogStore.set((prev) => prev.map((x) => (x.id === l.id ? { ...x, checkOut: new Date().toISOString() } : x)));
    toast.success(`${l.name} check-out`);
  };

  const setBooking = (b: VisitBooking, status: VisitBooking["status"]) => {
    visitBookingStore.set((prev) => prev.map((x) => (x.id === b.id ? { ...x, status } : x)));
    toast.success(`Booking ${b.guardian}: ${status}`);
  };

  const toggleSchedule = (id: string, active: boolean) => {
    visitScheduleStore.set((prev) => prev.map((s) => (s.id === id ? { ...s, active } : s)));
  };

  return (
    <PageShell
      title="Kunjungan / Visitors"
      subtitle="Buku tamu, jadwal kunjungan wali, dan booking slot"
      actions={canManage && <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Check-in Tamu</Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={UserCheck} label="Tamu di dalam area" value={inside.length} tone="warning" />
        <MiniStat icon={Users} label="Tamu hari ini" value={logs.filter((l) => l.checkIn.slice(0, 10) === today()).length} />
        <MiniStat icon={CalendarDays} label="Booking terjadwal" value={upcoming.length} tone="info" />
        <MiniStat icon={CalendarDays} label="Jadwal aktif" value={schedules.filter((s) => s.active).length} tone="success" />
      </div>

      <Tabs defaultValue="log">
        <TabsList>
          <TabsTrigger value="log">Buku Tamu</TabsTrigger>
          <TabsTrigger value="bookings">Booking Wali</TabsTrigger>
          <TabsTrigger value="schedule">Jadwal Kunjungan</TabsTrigger>
        </TabsList>

        <TabsContent value="log" className="mt-4">
          <Section title="Buku tamu" description="Data tamu dihapus otomatis setelah 90 hari (UU PDP).">
            <DataTable
              unit="tamu"
              filter={{
                search: (l) => `${l.name} ${l.visiting} ${l.purpose} ${l.idNumber} ${l.phone}`,
                searchPlaceholder: "Cari tamu / yang dikunjungi / keperluan...",
                filters: [
                  { key: "relation", label: "Hubungan", get: (l) => l.relation },
                  { key: "inside", label: "Status", get: (l) => (l.checkOut ? "Sudah keluar" : "Masih di dalam") },
                  { key: "officer", label: "Petugas", get: (l) => l.officer },
                  { key: "branch", label: "Cabang", get: (l) => l.branch },
                ],
                dateRange: { label: "Masuk", get: (l) => l.checkIn },
              }}
              rows={logs}
              rowKey={(l) => l.id}
              columns={[
                { header: "Tamu", cell: (l) => <div><p className="font-medium">{l.name}</p><p className="text-[10px] text-muted-foreground">{l.relation}</p></div> },
                { header: "Identitas", cell: (l) => (
                  <div className="font-mono text-[11px]">
                    <p>NIK {l.idNumber}</p>
                    <p className="text-muted-foreground">{l.phone}</p>
                  </div>
                ) },
                { header: "Mengunjungi", cell: (l) => <div><p className="text-xs">{l.visiting}</p><p className="text-[10px] text-muted-foreground">{l.purpose}</p></div> },
                { header: "Masuk", cell: (l) => <span className="text-xs whitespace-nowrap">{fmtDateTime(l.checkIn)}</span> },
                { header: "Keluar", cell: (l) => l.checkOut ? <span className="text-xs whitespace-nowrap">{fmtDateTime(l.checkOut)}</span> : <Pill tone="warning">Di dalam</Pill> },
                { header: "", cell: (l) => !l.checkOut && canManage ? <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => checkOut(l)}><LogOut className="h-3 w-3 mr-1" />Keluar</Button> : null },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="bookings" className="mt-4">
          <Section title="Booking slot kunjungan" description="Dibuat wali melalui Portal Wali Santri">
            <DataTable
              rows={[...bookings].sort((a, b) => b.date.localeCompare(a.date))}
              unit="booking"
              filter={{
                search: (b) => `${b.guardian} ${b.student}`,
                searchPlaceholder: "Cari wali / santri...",
                filters: [
                  { key: "status", label: "Status", get: (b) => b.status },
                  { key: "slot", label: "Slot", get: (b) => b.slot },
                  { key: "branch", label: "Cabang", get: (b) => b.branch },
                ],
                dateRange: { label: "Tanggal kunjungan", get: (b) => b.date },
              }}
              rowKey={(b) => b.id}
              columns={[
                { header: "Tanggal", cell: (b) => <span className="text-xs whitespace-nowrap">{fmtDate(b.date, "EEE, d MMM")} · {b.slot}</span> },
                { header: "Wali", cell: (b) => <div><p className="font-medium">{b.guardian}</p><p className="text-[10px] text-muted-foreground">{b.visitors} orang</p></div> },
                { header: "Santri", cell: (b) => b.student },
                { header: "Status", cell: (b) => <Pill tone={bookingTone[b.status]}>{b.status}</Pill> },
                { header: "", cell: (b) => b.status === "Terjadwal" && canManage ? (
                  <div className="flex gap-1.5">
                    <Button size="sm" className="h-7 text-xs" onClick={() => setBooking(b, "Hadir")}>Hadir</Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setBooking(b, "Tidak Hadir")}>Tidak hadir</Button>
                  </div>
                ) : null },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="schedule" className="mt-4">
          <DataList
            bare
            rows={schedules}
            rowKey={(s) => s.id}
            unit="jadwal"
            className="grid sm:grid-cols-2 gap-3"
            filter={{
              search: (s) => `${s.location} ${s.day}`,
              searchPlaceholder: "Cari lokasi / hari...",
              filters: [
                { key: "audience", label: "Santri", get: (s) => s.audience },
                { key: "day", label: "Hari", get: (s) => s.day },
                { key: "active", label: "Status", get: (s) => (s.active ? "Aktif" : "Nonaktif") },
                { key: "branch", label: "Cabang", get: (s) => s.branch },
              ],
            }}
            render={(s) => {
              const booked = upcoming.filter((b) => b.scheduleId === s.id).reduce((n, b) => n + b.visitors, 0);
              return (
                <div className="bg-card border rounded-xl p-4 space-y-2 h-full">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold">{s.day}, {s.weeks}</p>
                      <p className="text-xs text-muted-foreground">{s.startTime}–{s.endTime} · {s.location} · {s.branch}</p>
                    </div>
                    <Switch checked={s.active} disabled={!canManage} onCheckedChange={(v) => toggleSchedule(s.id, v)} aria-label="Aktifkan jadwal" />
                  </div>
                  <div className="flex gap-2">
                    <Pill tone="primary">Santri {s.audience}</Pill>
                    <Pill tone={booked >= s.quota ? "danger" : "muted"}>Kuota {booked}/{s.quota} tamu</Pill>
                  </div>
                </div>
              );
            }}
          />
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Check-in tamu</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5"><Label>Nama tamu</Label><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
            <div className="space-y-1.5"><Label>NIK (opsional)</Label><Input inputMode="numeric" maxLength={16} value={form.idNumber} onChange={(e) => setForm((f) => ({ ...f, idNumber: e.target.value.replace(/\D/g, "") }))} /></div>
            <div className="space-y-1.5"><Label>Telepon</Label><Input inputMode="tel" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></div>
            <div className="space-y-1.5">
              <Label>Hubungan</Label>
              <Select value={form.relation} onValueChange={(v) => setForm((f) => ({ ...f, relation: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["Ayah", "Ibu", "Saudara", "Wali lain", "Vendor", "Tamu dinas"].map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Mengunjungi</Label>
              <Select value={form.visiting} onValueChange={(v) => setForm((f) => ({ ...f, visiting: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Kantor / Tata Usaha">Kantor / Tata Usaha</SelectItem>
                  {students.map((s) => <SelectItem key={s.nis} value={s.name}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5"><Label>Keperluan</Label><Input value={form.purpose} onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))} /></div>
            <p className="col-span-2 text-[11px] text-muted-foreground">Data tamu hanya digunakan untuk keamanan pondok dan dihapus setelah 90 hari sesuai kebijakan retensi.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={checkIn}>Check-in</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default Visitors;
