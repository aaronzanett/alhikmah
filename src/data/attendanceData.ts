import { createStore } from "@/lib/store";
import { dayOffset, seeded } from "@/lib/dates";
import { mockStudents } from "@/data/mockData";

export type AttendanceStatus = "Hadir" | "Sakit" | "Izin" | "Alpha";
export type AttendanceCategory = "kelas" | "asrama" | "shalat";

export const PRAYERS = ["Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya"] as const;
export type Prayer = (typeof PRAYERS)[number];

export const CATEGORY_META: Record<AttendanceCategory, { label: string; description: string; sessions: readonly string[] }> = {
  kelas: { label: "Kelas (KBM)", description: "Kehadiran kegiatan belajar mengajar formal & diniyah", sessions: ["KBM"] },
  asrama: { label: "Apel Asrama", description: "Apel malam / roll call kamar oleh musyrif", sessions: ["Apel Malam"] },
  shalat: { label: "Shalat Berjamaah", description: "Kehadiran shalat lima waktu berjamaah di masjid", sessions: PRAYERS },
};

export interface AttendanceRecord {
  id: string;
  date: string;
  nis: string;
  category: AttendanceCategory;
  session: string;
  status: AttendanceStatus;
}

const rand = seeded(1453);
const pool: AttendanceStatus[] = ["Hadir", "Hadir", "Hadir", "Hadir", "Hadir", "Hadir", "Hadir", "Hadir", "Izin", "Alpha"];
const records: AttendanceRecord[] = [];
let n = 0;
for (let d = 13; d >= 1; d--) {
  const date = dayOffset(-d);
  const isFriday = new Date(`${date}T00:00:00`).getDay() === 5;
  for (const s of mockStudents.filter((x) => x.status === "Aktif")) {
    for (const category of ["kelas", "asrama", "shalat"] as AttendanceCategory[]) {
      if (category === "kelas" && isFriday) continue; // Jumat libur KBM
      for (const session of CATEGORY_META[category].sessions) {
        records.push({ id: `ATT-${++n}`, date, nis: s.nis, category, session, status: pool[Math.floor(rand() * pool.length)] });
      }
    }
  }
}

export const attendanceStore = createStore<AttendanceRecord[]>("attendance", records);
