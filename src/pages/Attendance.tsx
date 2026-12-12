import { useCallback, useMemo, useState } from "react";
import { fmtDate } from "@/lib/dates";
import { notifyGuardians } from "@/lib/notify";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  AlertCircle, BookOpen, Calendar, CheckCircle2, ChevronLeft, ChevronRight, Clock, Home, Moon, Stethoscope, Users, XCircle,
} from "lucide-react";
import { addDays, addWeeks, format, isSameDay, parseISO, startOfWeek, subWeeks } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useListFilter, usePagination } from "@/hooks/use-list-controls";
import { FilterBar, Paginator } from "@/components/data/ListControls";
import { newId, useStore } from "@/lib/store";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { studentStore } from "@/data/studentStore";
import { clinicCoverFor, clinicStore, type ClinicVisit } from "@/data/clinicData";
import { leaveStore, type LeaveRequest } from "@/data/leaveData";
import {
  CATEGORY_META, attendanceStore, type AttendanceCategory, type AttendanceStatus as Status,
} from "@/data/attendanceData";

const STATUSES: Status[] = ["Hadir", "Sakit", "Izin", "Alpha"];

const statusConfig: Record<Status, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  Hadir: { icon: CheckCircle2, color: "text-green-600", bg: "bg-green-50 border-green-200 text-green-700", label: "Hadir" },
  Sakit: { icon: AlertCircle, color: "text-blue-600", bg: "bg-blue-50 border-blue-200 text-blue-700", label: "Sakit" },
  Izin: { icon: Clock, color: "text-amber-600", bg: "bg-amber-50 border-amber-200 text-amber-700", label: "Izin" },
  Alpha: { icon: XCircle, color: "text-red-600", bg: "bg-red-50 border-red-200 text-red-700", label: "Alpha" },
};

const categoryIcon: Record<AttendanceCategory, React.ElementType> = { kelas: BookOpen, asrama: Home, shalat: Moon };

type Source = "manual" | "clinic" | "leave";
interface CellState { status: Status | null; source: Source; clinic?: ClinicVisit; leave?: LeaveRequest }

const StatusBadge = ({ status }: { status: Status }) => {
  const cfg = statusConfig[status];
  const Icon = cfg.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium", cfg.bg)}>
      <Icon className="h-3 w-3" />
      {cfg.label}
    </span>
  );
};

const StatusDot = ({ cell, onClick, disabled }: { cell: CellState; onClick?: () => void; disabled?: boolean }) => {
  if (!cell.status) {
    return (
      <button disabled={disabled} onClick={onClick} className="h-8 w-8 rounded-lg border-2 border-dashed border-muted-foreground/20 flex items-center justify-center hover:border-primary/40 transition-colors disabled:cursor-default">
        <span className="text-muted-foreground/30 text-xs">—</span>
      </button>
    );
  }
  const cfg = statusConfig[cell.status];
  const Icon = cell.source === "clinic" ? Stethoscope : cell.source === "leave" ? Home : cfg.icon;
  const title = cell.source === "clinic" ? `Sakit — dari klinik: ${cell.clinic?.diagnosis}` : cell.source === "leave" ? `Izin ${cell.leave?.type} (${cell.leave?.id})` : cfg.label;
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={cn("relative h-8 w-8 rounded-lg flex items-center justify-center transition-all hover:scale-110 disabled:hover:scale-100 disabled:cursor-default", cfg.bg, cell.source !== "manual" && "ring-1 ring-offset-1 ring-current")}
      title={title}
      aria-label={title}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
};

const Attendance = () => {
  const { scope } = useBranch();
  const { can } = usePermissions();
  const canManage = can("attendance.manage");
  const allStudents = useStore(studentStore);
  const students = useMemo(() => scope(allStudents, (s) => s.branch).filter((s) => s.status === "Aktif"), [allStudents, scope]);
  const records = useStore(attendanceStore);
  const visits = useStore(clinicStore);
  const leaves = useStore(leaveStore);

  const [category, setCategory] = useState<AttendanceCategory>("kelas");
  const [session, setSession] = useState<string>(CATEGORY_META.kelas.sessions[0]);
  const [currentWeekStart, setCurrentWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [editingCell, setEditingCell] = useState<{ nis: string; student: string; date: string; current: CellState } | null>(null);

  const today = new Date();
  const days = category === "kelas" ? 6 : 7;
  const weekDays = useMemo(() => Array.from({ length: days }, (_, i) => addDays(currentWeekStart, i)), [currentWeekStart, days]);

  const changeCategory = (c: AttendanceCategory) => {
    setCategory(c);
    setSession(CATEGORY_META[c].sessions[0]);
  };

  /** Clinic rest days and approved home leave override manual entries. */
  const getCell = useCallback((nis: string, name: string, date: Date): CellState => {
    const dateStr = format(date, "yyyy-MM-dd");
    const clinic = clinicCoverFor(visits, name, dateStr);
    if (clinic) return { status: "Sakit", source: "clinic", clinic };
    const leave = leaves.find((l) => l.nis === nis && (l.status === "Keluar" || l.status === "Kembali") &&
      dateStr >= (l.checkedOutAt ?? l.departAt).slice(0, 10) && dateStr <= (l.returnedAt ?? l.expectedReturn).slice(0, 10));
    if (leave) return { status: "Izin", source: "leave", leave };
    const rec = records.find((r) => r.nis === nis && r.date === dateStr && r.category === category && r.session === session);
    return { status: rec?.status ?? null, source: "manual" };
  }, [visits, leaves, records, category, session]);

  /** Most notable status of a santri in the visible week, used by the "Kehadiran pekan ini" filter. */
  const weekSummary = (nis: string, name: string) => {
    const statuses = weekDays.map((d) => getCell(nis, name, d).status);
    if (statuses.includes("Alpha")) return "Ada Alpha";
    if (statuses.includes("Sakit")) return "Ada Sakit";
    if (statuses.includes("Izin")) return "Ada Izin";
    if (statuses.some((x) => x === null)) return "Belum lengkap";
    return "Hadir penuh";
  };

  const studentFilter = useListFilter(students, {
    search: (s) => `${s.name} ${s.nis}`,
    searchPlaceholder: "Cari santri / NIS...",
    filters: [
      { key: "class", label: "Kelas", get: (s) => s.class },
      { key: "room", label: "Kamar", get: (s) => s.room },
      { key: "gender", label: "L/P", get: (s) => s.gender },
      { key: "week", label: "Kehadiran pekan ini", get: (s) => weekSummary(s.nis, s.name) },
      { key: "branch", label: "Cabang", get: (s) => s.branch },
    ],
  });
  const filteredStudents = useMemo(
    () => [...studentFilter.filtered].sort((a, b) => a.class.localeCompare(b.class) || a.name.localeCompare(b.name)),
    [studentFilter.filtered],
  );
  const pager = usePagination(filteredStudents);

  const handleStatusChange = (status: Status) => {
    if (!editingCell) return;
    const { nis, student, date } = editingCell;
    attendanceStore.set((prev) => {
      const idx = prev.findIndex((r) => r.nis === nis && r.date === date && r.category === category && r.session === session);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], status };
        return updated;
      }
      return [...prev, { id: newId("ATT"), date, nis, category, session, status }];
    });
    if (status === "Alpha") {
      void notifyGuardians([{ trigger: "absence_alpha", nis, ref: `${nis}-${date}-${category}-${session}`, link: "/portal/attendance", vars: { kegiatan: `${CATEGORY_META[category].label} ${session}`, tanggal: fmtDate(date) } }]);
    }
    toast.success(`${student}: ${status}`, {
      description: status === "Alpha" ? "Notifikasi ketidakhadiran masuk ke portal wali." : `${CATEGORY_META[category].label} · ${session}`,
    });
    setEditingCell(null);
  };

  const weekStats = useMemo(() => {
    const stats = { Hadir: 0, Sakit: 0, Izin: 0, Alpha: 0, total: 0 };
    filteredStudents.forEach((s) => {
      weekDays.forEach((day) => {
        const { status } = getCell(s.nis, s.name, day);
        if (status) {
          stats[status]++;
          stats.total++;
        }
      });
    });
    return stats;
  }, [getCell, filteredStudents, weekDays]);

  const meta = CATEGORY_META[category];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-foreground">Absensi / Attendance</h1>
        <p className="text-sm text-muted-foreground">Kehadiran kelas, apel asrama, dan shalat berjamaah — terhubung dengan klinik & perizinan. Data yang ditampilkan: 400 hari terakhir.</p>
      </div>

      <Tabs value={category} onValueChange={(v) => changeCategory(v as AttendanceCategory)}>
        <TabsList>
          {(Object.keys(CATEGORY_META) as AttendanceCategory[]).map((c) => {
            const Icon = categoryIcon[c];
            return <TabsTrigger key={c} value={c} className="gap-1.5"><Icon className="h-3.5 w-3.5" />{CATEGORY_META[c].label}</TabsTrigger>;
          })}
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STATUSES.map((status) => {
          const cfg = statusConfig[status];
          const Icon = cfg.icon;
          const count = weekStats[status];
          const pct = weekStats.total > 0 ? Math.round((count / weekStats.total) * 100) : 0;
          return (
            <div key={status} className="bg-card border rounded-xl p-4 flex items-center gap-3">
              <div className={cn("h-10 w-10 rounded-lg flex items-center justify-center", cfg.bg)}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xl font-bold text-foreground">{count}</p>
                <p className="text-[11px] text-muted-foreground">{cfg.label} ({pct}%)</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 bg-card border rounded-xl px-3 py-2">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentWeekStart((w) => subWeeks(w, 1))} aria-label="Pekan sebelumnya">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 text-sm font-medium text-foreground min-w-[200px] justify-center">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span>
              {format(weekDays[0], "d MMM", { locale: idLocale })} — {format(weekDays[weekDays.length - 1], "d MMM yyyy", { locale: idLocale })}
            </span>
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setCurrentWeekStart((w) => addWeeks(w, 1))} aria-label="Pekan berikutnya">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {meta.sessions.length > 1 && (
            <div className="flex rounded-lg border bg-card p-0.5">
              {meta.sessions.map((s) => (
                <button key={s} onClick={() => setSession(s)}
                  className={cn("px-3 py-1.5 text-xs rounded-md transition-colors", session === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <FilterBar state={studentFilter} />

      <div className="bg-card border rounded-xl shadow-card overflow-hidden">
        <div className="px-4 py-2.5 border-b text-xs text-muted-foreground">{meta.description}{meta.sessions.length > 1 && ` · sesi ${session}`}</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left px-4 py-3 font-semibold text-foreground text-xs uppercase tracking-wider sticky left-0 bg-muted/30 z-10 min-w-[180px]">
                  <div className="flex items-center gap-2"><Users className="h-3.5 w-3.5" />Santri</div>
                </th>
                <th className="px-2 py-3 font-medium text-muted-foreground text-xs min-w-[60px]">Kelas</th>
                {weekDays.map((day) => {
                  const isToday = isSameDay(day, today);
                  return (
                    <th key={day.toISOString()} className={cn("px-2 py-3 text-center min-w-[64px]", isToday && "bg-primary/5")}>
                      <div className={cn("flex flex-col items-center gap-0.5", isToday && "text-primary")}>
                        <span className="text-[10px] uppercase font-medium tracking-wider">{format(day, "EEE", { locale: idLocale })}</span>
                        <span className={cn("text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full", isToday && "bg-primary text-primary-foreground")}>
                          {format(day, "d")}
                        </span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {pager.pageRows.map((student, idx) => (
                <tr key={student.nis} className={cn("border-b last:border-0 hover:bg-muted/20 transition-colors", idx % 2 === 0 && "bg-muted/5")}>
                  <td className="px-4 py-2.5 font-medium text-foreground text-sm sticky left-0 bg-card z-10">{student.name}</td>
                  <td className="px-2 py-2.5"><Badge variant="outline" className="text-[10px] font-normal">{student.class}</Badge></td>
                  {weekDays.map((day) => {
                    const cell = getCell(student.nis, student.name, day);
                    const isToday = isSameDay(day, today);
                    const future = day > today && !isToday;
                    return (
                      <td key={day.toISOString()} className={cn("px-2 py-2.5 text-center", isToday && "bg-primary/5")}>
                        <div className="flex justify-center">
                          <StatusDot
                            cell={cell}
                            disabled={!canManage || future || cell.source !== "manual"}
                            onClick={() => setEditingCell({ nis: student.nis, student: student.name, date: format(day, "yyyy-MM-dd"), current: cell })}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredStudents.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Tidak ada santri yang cocok dengan filter.</p>}
        <Paginator state={pager} unit="santri" />

        <div className="px-4 py-3 border-t bg-muted/10 flex flex-wrap items-center gap-4">
          <span className="text-[11px] text-muted-foreground font-medium">Keterangan:</span>
          {STATUSES.map((status) => <StatusBadge key={status} status={status} />)}
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Stethoscope className="h-3 w-3" />otomatis dari <Link to="/clinic" className="underline">Klinik</Link></span>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Home className="h-3 w-3" />otomatis dari <Link to="/leave" className="underline">Perizinan</Link></span>
          {canManage && <span className="text-[11px] text-muted-foreground ml-auto">Klik sel untuk mengubah status</span>}
        </div>
      </div>

      <Dialog open={!!editingCell} onOpenChange={(o) => !o && setEditingCell(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Ubah Status Kehadiran</DialogTitle>
            {editingCell && (
              <p className="text-sm text-muted-foreground">
                {editingCell.student} — {format(parseISO(editingCell.date), "EEEE, d MMMM yyyy", { locale: idLocale })} · {meta.label}{meta.sessions.length > 1 && ` (${session})`}
              </p>
            )}
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-4">
            {STATUSES.map((status) => {
              const cfg = statusConfig[status];
              const Icon = cfg.icon;
              const isActive = editingCell?.current.status === status;
              return (
                <button
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all hover:scale-[1.02]",
                    isActive ? "border-primary bg-primary/5 shadow-sm" : "border-muted hover:border-primary/30",
                  )}
                >
                  <Icon className={cn("h-6 w-6", cfg.color)} />
                  <span className="text-sm font-medium text-foreground">{cfg.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">Sakit sebaiknya dicatat melalui Klinik agar tercatat di semua kategori absensi.</p>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default Attendance;
