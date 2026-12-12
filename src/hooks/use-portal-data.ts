import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { formatRupiah } from "@/lib/finance";
import { useChild } from "@/hooks/use-child";
import { attendanceStore } from "@/data/attendanceData";
import { billStore } from "@/data/financeData";
import { branchStore, classStore, gradeStore, savingsStore } from "@/data/schoolData";
import { tahfidzTargetStore } from "@/data/tahfidzData";
import { DAYS, PERIODS, scheduleStore } from "@/data/teacherData";

/**
 * Data for the wali and santri portals, read from the same stores the admin pages use.
 * The server only returns rows for the signed-in account's santri; the filters here are a second guard.
 */

const DAY_NAMES = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
/** "2026-03-05" → "5 Mar 2026". */
export const formatDate = (iso: string) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};
const rp = (n: number | string) => formatRupiah(Number(n) || 0);

// ─── Kehadiran ───

export type PortalAttendanceStatus = "hadir" | "sakit" | "izin" | "alpa";
export interface PortalAttendanceDay {
  date: string;
  day: string;
  status: PortalAttendanceStatus;
  session: string;
  note?: string;
}
const STATUS_MAP: Record<string, PortalAttendanceStatus> = { Hadir: "hadir", Sakit: "sakit", Izin: "izin", Alpha: "alpa" };
const SEVERITY: PortalAttendanceStatus[] = ["hadir", "izin", "sakit", "alpa"];

/** Class attendance per day (the worst status of the day wins), newest first. */
export function usePortalAttendance(limit = 30): PortalAttendanceDay[] {
  const { nis } = useChild();
  const all = useStore(attendanceStore);
  return useMemo(() => {
    const byDate = new Map<string, { status: PortalAttendanceStatus; sessions: string[]; missed: string[] }>();
    for (const r of all) {
      if (r.nis !== nis || r.category !== "kelas") continue;
      const status = STATUS_MAP[r.status] ?? "hadir";
      const day = byDate.get(r.date) ?? { status: "hadir" as PortalAttendanceStatus, sessions: [], missed: [] };
      if (SEVERITY.indexOf(status) > SEVERITY.indexOf(day.status)) day.status = status;
      day.sessions.push(r.session);
      if (status !== "hadir") day.missed.push(`${r.session}: ${r.status}`);
      byDate.set(r.date, day);
    }
    return [...byDate.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, limit)
      .map(([date, d]) => ({
        date: formatDate(date),
        day: DAY_NAMES[new Date(`${date}T00:00:00`).getDay()],
        status: d.status,
        session: d.sessions.join(", "),
        note: d.missed.length ? d.missed.join(" · ") : undefined,
      }));
  }, [all, nis, limit]);
}

// ─── Tagihan ───

export type PortalBillStatus = "paid" | "unpaid" | "overdue";
export interface PortalBill {
  id: string;
  name: string;
  amount: string;
  due: string;
  status: PortalBillStatus;
  category: string;
  paidAt?: string;
}
const monthLabel = (period: string) => {
  const d = new Date(`${period}-01T00:00:00`);
  return Number.isNaN(d.getTime()) ? period : d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

export function usePortalBills(): PortalBill[] {
  const { nis } = useChild();
  const bills = useStore(billStore);
  return useMemo(
    () =>
      bills
        .filter((b) => b.nis === nis)
        .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
        .map((b) => ({
          id: b.id,
          name: `${b.category} ${monthLabel(b.period)}`,
          amount: rp(b.total),
          due: formatDate(b.dueDate),
          status: b.status === "Lunas" ? "paid" : b.status === "Terlambat" ? "overdue" : "unpaid",
          category: b.category,
          paidAt: b.paidAt ? formatDate(b.paidAt) : undefined,
        })),
    [bills, nis],
  );
}

// ─── Tabungan ───

export interface PortalSavingsRecord {
  date: string;
  description: string;
  type: "deposit" | "withdraw";
  amount: string;
  balance: string;
}

export function usePortalSavings() {
  const { nis } = useChild();
  const accounts = useStore(savingsStore);
  return useMemo(() => {
    const account = accounts.find((a) => a.nis === nis);
    const txs = [...(account?.transactions ?? [])].sort((a, b) => a.date.localeCompare(b.date));
    let running = 0;
    const records: PortalSavingsRecord[] = txs.map((t) => {
      running += t.type === "deposit" ? t.amount : -t.amount;
      return { date: formatDate(t.date), description: t.description, type: t.type, amount: rp(t.amount), balance: rp(running) };
    });
    const deposits = txs.filter((t) => t.type === "deposit").reduce((s, t) => s + t.amount, 0);
    const withdrawals = txs.filter((t) => t.type === "withdraw").reduce((s, t) => s + t.amount, 0);
    const month = new Date().toISOString().slice(0, 7);
    const thisMonth = txs.filter((t) => t.date.startsWith(month));
    const monthDeposits = thisMonth.filter((t) => t.type === "deposit").reduce((s, t) => s + t.amount, 0);
    const monthWithdrawals = thisMonth.filter((t) => t.type === "withdraw").reduce((s, t) => s + t.amount, 0);
    return { hasAccount: !!account, balance: running, deposits, withdrawals, monthDeposits, monthWithdrawals, records: records.reverse() };
  }, [accounts, nis]);
}

// ─── Nilai & rapor ───

export interface PortalSubjectScore {
  name: string;
  score: number;
  grade: string;
  teacher: string;
  tugas: number;
  uts: number;
  uas: number;
  praktik: number;
}
export interface PortalSemester {
  subjects: PortalSubjectScore[];
  rank: number;
  totalClass: number;
  parallel: number;
  totalParallel: number;
  hafalan: number;
  hafalanTarget: number;
}
const letter = (n: number) => (n >= 90 ? "A+" : n >= 85 ? "A" : n >= 80 ? "A-" : n >= 75 ? "B+" : n >= 70 ? "B" : n >= 65 ? "B-" : "C");

export function usePortalGrades() {
  const { nis } = useChild();
  const grades = useStore(gradeStore);
  const targets = useStore(tahfidzTargetStore);
  const [ranks, setRanks] = useState<Record<string, { rank: number; totalClass: number; parallel: number; totalParallel: number }>>({});

  useEffect(() => {
    const ctrl = new AbortController();
    api<{ semesters: typeof ranks }>("/portal/grade-summary", { signal: ctrl.signal })
      .then((r) => setRanks(r.semesters))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [nis]);

  return useMemo(() => {
    const target = targets.find((t) => t.nis === nis);
    const hafalan = target?.completedJuz.length ?? 0;
    const bySemester = new Map<string, Map<string, PortalSubjectScore>>();
    for (const g of grades) {
      if (g.nis !== nis) continue;
      const subjects = bySemester.get(g.semester) ?? new Map<string, PortalSubjectScore>();
      const s = subjects.get(g.subject) ?? { name: g.subject, score: 0, grade: "", teacher: g.teacher ?? "-", tugas: 0, uts: 0, uas: 0, praktik: 0 };
      const key = ({ Tugas: "tugas", UTS: "uts", UAS: "uas", Praktik: "praktik" } as const)[g.type as "Tugas"];
      if (key) s[key] = g.score;
      subjects.set(g.subject, s);
      bySemester.set(g.semester, subjects);
    }
    const data: Record<string, PortalSemester> = {};
    for (const [semester, subjects] of bySemester) {
      const list = [...subjects.values()].map((s) => {
        const parts = [s.tugas, s.uts, s.uas, s.praktik].filter((n) => n > 0);
        const score = parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : 0;
        return { ...s, score, grade: letter(score) };
      });
      const r = ranks[semester];
      data[semester] = {
        subjects: list,
        rank: r?.rank ?? 0,
        totalClass: r?.totalClass ?? 0,
        parallel: r?.parallel ?? 0,
        totalParallel: r?.totalParallel ?? 0,
        hafalan,
        hafalanTarget: target?.targetJuz ?? 30,
      };
    }
    // Oldest → newest, like the semester picker expects.
    const order = (s: string) => {
      const [term, year] = s.split(" ");
      return `${year}-${term === "Genap" ? 2 : 1}`;
    };
    const semesters = Object.keys(data).sort((a, b) => order(a).localeCompare(order(b)));
    return { semesters, data };
  }, [grades, targets, ranks, nis]);
}

/** Latest individual scores, newest first. */
export function useRecentGrades(limit = 3) {
  const { nis } = useChild();
  const grades = useStore(gradeStore);
  return useMemo(
    () => grades.filter((g) => g.nis === nis).slice(-limit).reverse().map((g) => ({ subject: g.subject, type: g.type, score: g.score, date: g.semester })),
    [grades, nis, limit],
  );
}

// ─── Jadwal ───

export interface PortalScheduleItem {
  time: string;
  subject: string;
  teacher: string;
  room: string;
  type?: "academic" | "tahfidz" | "extracurricular";
}

/** Weekly class timetable of the santri's class (Admin › Guru › Jadwal). */
export function usePortalSchedule() {
  const { child } = useChild();
  const slots = useStore(scheduleStore);
  return useMemo(() => {
    const byDay: Record<string, PortalScheduleItem[]> = {};
    for (const day of DAYS) {
      byDay[day] = slots
        .filter((s) => s.className === child?.class && s.day === day)
        .sort((a, b) => a.period - b.period)
        .map((s) => ({
          time: PERIODS.find((p) => p.no === s.period)?.time.replace("–", " - ") ?? `Jam ke-${s.period}`,
          subject: s.subject,
          teacher: s.teacher,
          room: `Ruang ${s.className}`,
          type: /tahfidz/i.test(s.subject) ? "tahfidz" : "academic",
        }));
    }
    return { days: [...DAYS] as string[], byDay, className: child?.class ?? "" };
  }, [slots, child?.class]);
}

/** Today's lessons (empty on Fridays, the pesantren's day off). */
export function useTodaySchedule() {
  const { byDay } = usePortalSchedule();
  return byDay[DAY_NAMES[new Date().getDay()]] ?? [];
}

// ─── Ringkasan (beranda portal & profil) ───

/** "Rp 1,2 jt" style for small stat cards. */
const shortRupiah = (n: number) =>
  n >= 1_000_000 ? `Rp ${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : formatRupiah(n);

export function usePortalSummary() {
  const { child, nis, guardianName } = useChild();
  const attendance = usePortalAttendance(30);
  const bills = usePortalBills();
  const savings = usePortalSavings();
  const { semesters, data } = usePortalGrades();
  const targets = useStore(tahfidzTargetStore);
  const classes = useStore(classStore);
  const branches = useStore(branchStore);

  return useMemo(() => {
    const latest = data[semesters[semesters.length - 1]];
    const avg = latest?.subjects.length ? latest.subjects.reduce((s, x) => s + x.score, 0) / latest.subjects.length : null;
    const hadir = attendance.filter((a) => a.status === "hadir").length;
    const target = targets.find((t) => t.nis === nis);
    const cls = classes.find((c) => c.name === child?.class && c.branch === child?.branch) ?? classes.find((c) => c.name === child?.class);
    return {
      child,
      guardianName,
      initials: (child?.name ?? "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
      attendancePct: attendance.length ? `${Math.round((hadir / attendance.length) * 100)}%` : "-",
      averageScore: avg === null ? "-" : avg.toFixed(1),
      latestSemester: semesters[semesters.length - 1] ?? "",
      billsPaid: bills.filter((b) => b.status === "paid").length,
      billsTotal: bills.length,
      hafalan: target?.completedJuz.length ?? 0,
      hafalanTarget: target?.targetJuz ?? 0,
      tahfidzUstadz: target?.ustadz ?? "-",
      homeroomTeacher: cls?.teacher ?? "-",
      branchName: branches.find((b) => b.key === child?.branch)?.name ?? child?.branch ?? "-",
      savingsBalance: savings.hasAccount ? shortRupiah(savings.balance) : "-",
    };
  }, [child, guardianName, attendance, bills, savings, semesters, data, targets, classes, branches, nis]);
}
