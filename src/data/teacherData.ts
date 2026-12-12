import { createStore } from "@/lib/store";
import { dayOffset, seeded } from "@/lib/dates";

export interface Teacher {
  id: string;
  nip: string;
  name: string;
  gender: "L" | "P";
  branch: string;
  position: "Ustadz/Ustadzah" | "Wali Kelas" | "Musyrif" | "Kepala Bidang";
  employment: "Tetap" | "Honorer" | "Pengabdian";
  expertise: string;
  phone: string;
  ratePerSession: number;
  fixedAllowance: number;
  extraAllowance: number;
  status: "Aktif" | "Nonaktif";
}

export interface TeachingAssignment {
  id: string;
  teacherId: string;
  teacher: string;
  branch: string;
  subject: string;
  className: string;
  sessionsPerWeek: number;
  academicYear: string;
}

export const DAYS = ["Sabtu", "Ahad", "Senin", "Selasa", "Rabu", "Kamis"] as const;
export const PERIODS = [
  { no: 1, time: "07:00–07:45" }, { no: 2, time: "07:45–08:30" }, { no: 3, time: "08:30–09:15" },
  { no: 4, time: "09:30–10:15" }, { no: 5, time: "10:15–11:00" }, { no: 6, time: "11:00–11:45" },
] as const;

export interface ScheduleSlot {
  id: string;
  branch: string;
  className: string;
  day: (typeof DAYS)[number];
  period: number;
  assignmentId: string;
  subject: string;
  teacher: string;
}

export type TeacherAttendanceStatus = "Hadir" | "Izin" | "Sakit" | "Dinas Luar" | "Alpha";

export interface TeacherAttendance {
  id: string;
  date: string;
  teacherId: string;
  teacher: string;
  branch: string;
  status: TeacherAttendanceStatus;
  checkIn?: string;
  note?: string;
}

export interface PayrollRun {
  id: string;
  period: string; // YYYY-MM
  teacherId: string;
  status: "Draf" | "Disetujui" | "Dibayar";
  paidAt?: string;
}

const teachers: Teacher[] = [
  { id: "GR-01", nip: "198501012010", name: "Ust. Ahmad Syafii", gender: "L", branch: "Pusat", position: "Wali Kelas", employment: "Tetap", expertise: "Fiqih, Ushul Fiqih", phone: "081211110001", ratePerSession: 40000, fixedAllowance: 750000, extraAllowance: 300000, status: "Aktif" },
  { id: "GR-02", nip: "198703152012", name: "Ust. Muhammad Ali", gender: "L", branch: "Pusat", position: "Ustadz/Ustadzah", employment: "Tetap", expertise: "Nahwu, Sharaf", phone: "081211110002", ratePerSession: 40000, fixedAllowance: 750000, extraAllowance: 0, status: "Aktif" },
  { id: "GR-03", nip: "199002202015", name: "Ustz. Fatimah", gender: "P", branch: "Pusat", position: "Wali Kelas", employment: "Tetap", expertise: "Bahasa Arab", phone: "081211110003", ratePerSession: 40000, fixedAllowance: 750000, extraAllowance: 300000, status: "Aktif" },
  { id: "GR-04", nip: "199205102018", name: "Ust. Ibrahim", gender: "L", branch: "Pusat", position: "Ustadz/Ustadzah", employment: "Honorer", expertise: "Matematika", phone: "081211110004", ratePerSession: 35000, fixedAllowance: 300000, extraAllowance: 0, status: "Aktif" },
  { id: "GR-05", nip: "199408082019", name: "Ust. Hasan", gender: "L", branch: "Pusat", position: "Musyrif", employment: "Pengabdian", expertise: "Tahfidz", phone: "081211110005", ratePerSession: 30000, fixedAllowance: 500000, extraAllowance: 400000, status: "Aktif" },
  { id: "GR-06", nip: "198911112014", name: "Ust. Abdullah Hafidz", gender: "L", branch: "Pusat", position: "Kepala Bidang", employment: "Tetap", expertise: "Tahfidz, Tajwid", phone: "081211110006", ratePerSession: 45000, fixedAllowance: 1000000, extraAllowance: 500000, status: "Aktif" },
  { id: "GR-07", nip: "199112122016", name: "Ust. Fadil", gender: "L", branch: "Cabang 1", position: "Musyrif", employment: "Tetap", expertise: "Aqidah Akhlak", phone: "081211110007", ratePerSession: 35000, fixedAllowance: 600000, extraAllowance: 400000, status: "Aktif" },
  { id: "GR-08", nip: "199303032017", name: "Ustz. Aminah", gender: "P", branch: "Cabang 1", position: "Ustadz/Ustadzah", employment: "Honorer", expertise: "Bahasa Inggris", phone: "081211110008", ratePerSession: 35000, fixedAllowance: 300000, extraAllowance: 0, status: "Aktif" },
  { id: "GR-09", nip: "199506062020", name: "Ust. Rahmat", gender: "L", branch: "Cabang 2", position: "Wali Kelas", employment: "Tetap", expertise: "Hadits", phone: "081211110009", ratePerSession: 35000, fixedAllowance: 600000, extraAllowance: 300000, status: "Aktif" },
];

const assignments: TeachingAssignment[] = [
  { id: "TGS-01", teacherId: "GR-01", teacher: "Ust. Ahmad Syafii", branch: "Pusat", subject: "Fiqih", className: "X-A", sessionsPerWeek: 4, academicYear: "2025/2026" },
  { id: "TGS-02", teacherId: "GR-01", teacher: "Ust. Ahmad Syafii", branch: "Pusat", subject: "Fiqih", className: "XI-A", sessionsPerWeek: 4, academicYear: "2025/2026" },
  { id: "TGS-03", teacherId: "GR-02", teacher: "Ust. Muhammad Ali", branch: "Pusat", subject: "Nahwu", className: "X-A", sessionsPerWeek: 3, academicYear: "2025/2026" },
  { id: "TGS-04", teacherId: "GR-02", teacher: "Ust. Muhammad Ali", branch: "Pusat", subject: "Nahwu", className: "X-B", sessionsPerWeek: 3, academicYear: "2025/2026" },
  { id: "TGS-05", teacherId: "GR-03", teacher: "Ustz. Fatimah", branch: "Pusat", subject: "Bahasa Arab", className: "X-B", sessionsPerWeek: 4, academicYear: "2025/2026" },
  { id: "TGS-06", teacherId: "GR-03", teacher: "Ustz. Fatimah", branch: "Pusat", subject: "Bahasa Arab", className: "X-A", sessionsPerWeek: 4, academicYear: "2025/2026" },
  { id: "TGS-07", teacherId: "GR-04", teacher: "Ust. Ibrahim", branch: "Pusat", subject: "Matematika", className: "X-A", sessionsPerWeek: 4, academicYear: "2025/2026" },
  { id: "TGS-08", teacherId: "GR-04", teacher: "Ust. Ibrahim", branch: "Pusat", subject: "Matematika", className: "XII-A", sessionsPerWeek: 4, academicYear: "2025/2026" },
  { id: "TGS-09", teacherId: "GR-06", teacher: "Ust. Abdullah Hafidz", branch: "Pusat", subject: "Tahfidz", className: "X-A", sessionsPerWeek: 5, academicYear: "2025/2026" },
  { id: "TGS-10", teacherId: "GR-05", teacher: "Ust. Hasan", branch: "Pusat", subject: "Tajwid", className: "XI-A", sessionsPerWeek: 2, academicYear: "2025/2026" },
  { id: "TGS-11", teacherId: "GR-07", teacher: "Ust. Fadil", branch: "Cabang 1", subject: "Aqidah Akhlak", className: "X-A", sessionsPerWeek: 3, academicYear: "2025/2026" },
  { id: "TGS-12", teacherId: "GR-08", teacher: "Ustz. Aminah", branch: "Cabang 1", subject: "Bahasa Inggris", className: "X-A", sessionsPerWeek: 3, academicYear: "2025/2026" },
  { id: "TGS-13", teacherId: "GR-09", teacher: "Ust. Rahmat", branch: "Cabang 2", subject: "Hadits", className: "XI-B", sessionsPerWeek: 3, academicYear: "2025/2026" },
];

/** Auto-place assignments into a weekly grid (first free slot per class) as a starting schedule. */
function buildSchedule(list: TeachingAssignment[]): ScheduleSlot[] {
  const slots: ScheduleSlot[] = [];
  const busyClass = new Set<string>();
  const busyTeacher = new Set<string>();
  let n = 0;
  for (const a of list) {
    let remaining = a.sessionsPerWeek;
    for (const day of DAYS) {
      for (const p of PERIODS) {
        if (remaining === 0) break;
        const ck = `${a.branch}|${a.className}|${day}|${p.no}`;
        const tk = `${a.teacherId}|${day}|${p.no}`;
        if (busyClass.has(ck) || busyTeacher.has(tk)) continue;
        // spread across the week: at most one session of this assignment per day
        if (slots.some((s) => s.assignmentId === a.id && s.day === day)) continue;
        busyClass.add(ck);
        busyTeacher.add(tk);
        slots.push({ id: `JDW-${++n}`, branch: a.branch, className: a.className, day, period: p.no, assignmentId: a.id, subject: a.subject, teacher: a.teacher });
        remaining--;
      }
    }
  }
  return slots;
}

const rand = seeded(77);
const attendance: TeacherAttendance[] = [];
let k = 0;
for (let day = 6; day >= 0; day--) {
  for (const t of teachers) {
    const r = rand();
    const status: TeacherAttendanceStatus = r < 0.85 ? "Hadir" : r < 0.9 ? "Izin" : r < 0.94 ? "Sakit" : r < 0.97 ? "Dinas Luar" : "Alpha";
    attendance.push({
      id: `ABG-${++k}`, date: dayOffset(-day), teacherId: t.id, teacher: t.name, branch: t.branch, status,
      checkIn: status === "Hadir" ? `06:${String(30 + Math.floor(rand() * 29)).padStart(2, "0")}` : undefined,
    });
  }
}

export const teacherStore = createStore<Teacher[]>("teachers", teachers);
export const assignmentStore = createStore<TeachingAssignment[]>("teaching_assignments", assignments);
export const scheduleStore = createStore<ScheduleSlot[]>("teaching_schedule", buildSchedule(assignments));
export const teacherAttendanceStore = createStore<TeacherAttendance[]>("teacher_attendance", attendance);
export const payrollStore = createStore<PayrollRun[]>("payroll_runs", []);
export { buildSchedule };
