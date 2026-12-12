/** Pure domain rules for pesantren modules (tahfidz, discipline, leave). Unit-tested in pesantren.test.ts. */

// ─────────────────────────── Tahfidz ───────────────────────────

export type TahfidzType = "Setoran" | "Murajaah";
export type TahfidzGrade = "Mumtaz" | "Jayyid Jiddan" | "Jayyid" | "Maqbul" | "Ulang";

export interface TahfidzLog {
  id: string;
  date: string;
  nis: string;
  student: string;
  branch: string;
  type: TahfidzType;
  juz: number;
  surah: string;
  fromAyah: number;
  toAyah: number;
  grade: TahfidzGrade;
  ustadz: string;
  note?: string;
}

/** Grades that count as a passed setoran. "Ulang" means the student must repeat. */
export const PASSING_GRADES: TahfidzGrade[] = ["Mumtaz", "Jayyid Jiddan", "Jayyid", "Maqbul"];

export interface TahfidzProgress {
  /** Juz marked as fully memorized (from the student's record). */
  completedJuz: number[];
  targetJuz: number;
  percentOfTarget: number; // 0–100
  /** Passed setoran in the period, in ayat. */
  newAyat: number;
  murajaahSessions: number;
  repeatCount: number;
  lastSetoran?: TahfidzLog;
}

export function ayatCount(log: Pick<TahfidzLog, "fromAyah" | "toAyah">): number {
  return Math.max(0, log.toAyah - log.fromAyah + 1);
}

export function tahfidzProgress(logs: TahfidzLog[], completedJuz: number[], targetJuz: number): TahfidzProgress {
  const setoran = logs.filter((l) => l.type === "Setoran");
  const passed = setoran.filter((l) => PASSING_GRADES.includes(l.grade));
  const sorted = [...setoran].sort((a, b) => b.date.localeCompare(a.date));
  const unique = [...new Set(completedJuz)].filter((j) => j >= 1 && j <= 30);
  return {
    completedJuz: unique.sort((a, b) => a - b),
    targetJuz,
    percentOfTarget: targetJuz <= 0 ? 100 : Math.min(100, Math.round((unique.length / targetJuz) * 100)),
    newAyat: passed.reduce((s, l) => s + ayatCount(l), 0),
    murajaahSessions: logs.filter((l) => l.type === "Murajaah").length,
    repeatCount: setoran.filter((l) => l.grade === "Ulang").length,
    lastSetoran: sorted[0],
  };
}

// ─────────────────────────── Discipline ───────────────────────────

export type WarningLevel = "SP1" | "SP2" | "SP3";

export interface DisciplineThresholds {
  SP1: number;
  SP2: number;
  SP3: number;
}

export const DEFAULT_THRESHOLDS: DisciplineThresholds = { SP1: 50, SP2: 100, SP3: 150 };

export function totalPoints(records: { points: number; status?: string }[]): number {
  return records.filter((r) => r.status !== "Dibatalkan").reduce((s, r) => s + r.points, 0);
}

/** Highest warning letter the accumulated points qualify for, or null. */
export function warningLevel(points: number, t: DisciplineThresholds = DEFAULT_THRESHOLDS): WarningLevel | null {
  if (!(t.SP1 < t.SP2 && t.SP2 < t.SP3)) throw new Error("thresholds must be increasing: SP1 < SP2 < SP3");
  if (points >= t.SP3) return "SP3";
  if (points >= t.SP2) return "SP2";
  if (points >= t.SP1) return "SP1";
  return null;
}

/**
 * Warning letters that are due but not yet issued (in order). Letters are cumulative:
 * a student who jumps straight to 120 points is owed SP1 and SP2.
 */
export function pendingWarnings(points: number, issued: WarningLevel[], t: DisciplineThresholds = DEFAULT_THRESHOLDS): WarningLevel[] {
  const order: WarningLevel[] = ["SP1", "SP2", "SP3"];
  const reached = warningLevel(points, t);
  if (!reached) return [];
  return order.slice(0, order.indexOf(reached) + 1).filter((l) => !issued.includes(l));
}

// ─────────────────────────── Leave / perizinan ───────────────────────────

export type LeaveStatus = "Menunggu" | "Disetujui" | "Ditolak" | "Keluar" | "Kembali";

export interface LeaveTiming {
  status: LeaveStatus;
  expectedReturn: string; // ISO datetime
  returnedAt?: string | null;
}

/** Minutes late (0 if on time / not applicable). Late = still out after expected return, or returned after it. */
export function minutesLate(leave: LeaveTiming, now: Date): number {
  const expected = new Date(leave.expectedReturn).getTime();
  if (leave.status === "Kembali" && leave.returnedAt) {
    return Math.max(0, Math.round((new Date(leave.returnedAt).getTime() - expected) / 60000));
  }
  if (leave.status === "Keluar") return Math.max(0, Math.round((now.getTime() - expected) / 60000));
  return 0;
}

export function isOverdue(leave: LeaveTiming, now: Date): boolean {
  return leave.status === "Keluar" && minutesLate(leave, now) > 0;
}

export function formatLateness(minutes: number): string {
  if (minutes <= 0) return "Tepat waktu";
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return [d && `${d} hari`, h && `${h} jam`, m && `${m} menit`].filter(Boolean).join(" ");
}
