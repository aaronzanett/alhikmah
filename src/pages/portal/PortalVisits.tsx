import { useState } from "react";
import { motion } from "framer-motion";
import { CalendarCheck, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataList, Pill, Section } from "@/components/kit";
import { useChild } from "@/hooks/use-child";
import { newId, useStore } from "@/lib/store";
import { dayOffset, fmtDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { visitBookingStore, visitScheduleStore } from "@/data/visitorData";

const DAY_INDEX: Record<string, number> = { Ahad: 0, Senin: 1, Selasa: 2, Rabu: 3, Kamis: 4, Jumat: 5, Sabtu: 6 };

function slotsFor(start: string, end: string) {
  const [sh] = start.split(":").map(Number);
  const [eh] = end.split(":").map(Number);
  return Array.from({ length: Math.max(0, eh - sh) }, (_, i) => `${String(sh + i).padStart(2, "0")}:00–${String(sh + i + 1).padStart(2, "0")}:00`);
}

const PortalVisits = () => {
  const { child, nis, guardianName } = useChild();
  const audience = child?.gender === "P" ? "Putri" : "Putra";
  const schedules = useStore(visitScheduleStore).filter((s) => s.active && s.branch === child?.branch && (s.audience === "Semua" || s.audience === audience));
  const bookings = useStore(visitBookingStore);
  const mine = bookings.filter((b) => b.nis === nis).sort((a, b) => b.date.localeCompare(a.date));
  const [scheduleId, setScheduleId] = useState(schedules[0]?.id ?? "");
  const [slot, setSlot] = useState("");
  const [visitors, setVisitors] = useState("2");
  const schedule = schedules.find((s) => s.id === scheduleId);

  // Next date (within 14 days) that matches the schedule's weekday.
  const nextDate = schedule
    ? Array.from({ length: 14 }, (_, i) => dayOffset(i + 1)).find((d) => new Date(`${d}T00:00:00`).getDay() === DAY_INDEX[schedule.day])
    : undefined;
  const taken = (s: string) => bookings.filter((b) => b.scheduleId === scheduleId && b.date === nextDate && b.slot === s && b.status === "Terjadwal").length;

  const book = () => {
    if (!child || !schedule || !nextDate || !slot) return toast.error("Pilih jadwal dan slot");
    visitBookingStore.set((prev) => [...prev, {
      id: newId("BKG"), date: nextDate, scheduleId, slot, nis: child.nis, student: child.name, branch: child.branch,
      guardian: guardianName, visitors: Math.max(1, Number(visitors) || 1), status: "Terjadwal",
    }]);
    toast.success("Kunjungan terjadwal", { description: `${fmtDate(nextDate, "EEEE, d MMM")} · ${slot}. Tunjukkan nama wali di pos satpam.` });
    setSlot("");
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground">Jadwal Kunjungan</h2>

      <Section title="Pesan slot kunjungan" description={`Jadwal untuk santri ${audience.toLowerCase()} · ${child?.branch ?? ""}`}>
        <div className="p-5 space-y-4">
          {schedules.length === 0 && <p className="text-sm text-muted-foreground">Belum ada jadwal kunjungan aktif.</p>}
          <div className="grid sm:grid-cols-2 gap-2">
            {schedules.map((s) => (
              <button key={s.id} onClick={() => { setScheduleId(s.id); setSlot(""); }}
                className={cn("text-left rounded-xl border p-3 transition-colors", scheduleId === s.id ? "border-primary bg-primary/5" : "hover:bg-muted/40")}>
                <p className="text-sm font-semibold">{s.day}, {s.weeks}</p>
                <p className="text-[11px] text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{s.location} · {s.startTime}–{s.endTime}</p>
              </button>
            ))}
          </div>
          {schedule && nextDate && (
            <>
              <p className="text-sm">Tanggal terdekat: <b>{fmtDate(nextDate, "EEEE, d MMMM yyyy")}</b></p>
              <div className="flex flex-wrap gap-2">
                {slotsFor(schedule.startTime, schedule.endTime).map((s) => {
                  const full = taken(s) >= Math.ceil(schedule.quota / slotsFor(schedule.startTime, schedule.endTime).length);
                  return (
                    <button key={s} disabled={full} onClick={() => setSlot(s)}
                      className={cn("px-3 py-1.5 rounded-lg border text-xs", slot === s ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted", full && "opacity-40 line-through")}>
                      {s}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-end gap-3">
                <div className="space-y-1.5 w-32"><Label>Jumlah tamu</Label><Input type="number" min={1} max={5} value={visitors} onChange={(e) => setVisitors(e.target.value)} /></div>
                <Button onClick={book} disabled={!slot}><CalendarCheck className="h-4 w-4 mr-1" />Pesan</Button>
              </div>
            </>
          )}
        </div>
      </Section>

      <Section title="Kunjungan saya">
        <DataList
          rows={mine}
          unit="kunjungan"
          filter={{
            filters: [
              { key: "status", label: "Status", get: (b) => b.status },
              { key: "slot", label: "Slot", get: (b) => b.slot },
            ],
            dateRange: { label: "Tanggal", get: (b) => b.date },
          }}
          render={(b) => (
            <div key={b.id} className="flex items-center justify-between px-5 py-3">
              <div><p className="text-sm font-medium">{fmtDate(b.date, "EEEE, d MMM yyyy")}</p><p className="text-[11px] text-muted-foreground">{b.slot} · {b.visitors} tamu</p></div>
              <div className="flex items-center gap-2">
                <Pill tone={b.status === "Terjadwal" ? "info" : b.status === "Hadir" ? "success" : "muted"}>{b.status}</Pill>
                {b.status === "Terjadwal" && (
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => {
                    visitBookingStore.set((prev) => prev.map((x) => (x.id === b.id ? { ...x, status: "Batal" } : x)));
                    toast("Kunjungan dibatalkan");
                  }}>Batalkan</Button>
                )}
              </div>
            </div>
          )}
        />
      </Section>
    </motion.div>
  );
};

export default PortalVisits;
