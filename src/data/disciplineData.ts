import { createStore } from "@/lib/store";
import { dayOffset } from "@/lib/dates";
import { DEFAULT_THRESHOLDS, type DisciplineThresholds, type WarningLevel } from "@/lib/pesantren";

export type ViolationCategory = "Ringan" | "Sedang" | "Berat";

export interface ViolationType {
  id: string;
  name: string;
  category: ViolationCategory;
  points: number;
}

export interface ViolationRecord {
  id: string;
  date: string;
  nis: string;
  student: string;
  branch: string;
  violationId: string;
  violation: string;
  category: ViolationCategory;
  points: number;
  description: string;
  reporter: string;
  status: "Aktif" | "Dibatalkan";
}

export interface WarningLetter {
  id: string;
  number: string;
  nis: string;
  student: string;
  branch: string;
  level: WarningLevel;
  points: number;
  issuedAt: string;
  issuedBy: string;
  notifiedGuardian: boolean;
}

export const violationCatalog: ViolationType[] = [
  { id: "V01", name: "Terlambat shalat berjamaah", category: "Ringan", points: 5 },
  { id: "V02", name: "Tidak mengikuti apel malam", category: "Ringan", points: 5 },
  { id: "V03", name: "Tidak berseragam lengkap", category: "Ringan", points: 5 },
  { id: "V04", name: "Kamar tidak rapi saat piket", category: "Ringan", points: 5 },
  { id: "V05", name: "Membawa makanan ke kamar", category: "Ringan", points: 10 },
  { id: "V06", name: "Tidak masuk kelas tanpa izin", category: "Sedang", points: 25 },
  { id: "V07", name: "Keluar pondok tanpa izin", category: "Sedang", points: 30 },
  { id: "V08", name: "Membawa / menggunakan HP", category: "Sedang", points: 30 },
  { id: "V09", name: "Terlambat kembali dari izin pulang", category: "Sedang", points: 20 },
  { id: "V10", name: "Berkelahi", category: "Berat", points: 75 },
  { id: "V11", name: "Merokok", category: "Berat", points: 75 },
  { id: "V12", name: "Mencuri", category: "Berat", points: 100 },
];

const v = (id: string) => violationCatalog.find((x) => x.id === id)!;
const rec = (
  i: number, day: number, nis: string, student: string, branch: string, vid: string, description: string, reporter = "Ustadz Hamid",
): ViolationRecord => {
  const t = v(vid);
  return {
    id: `PLG-${String(i).padStart(3, "0")}`, date: dayOffset(-day), nis, student, branch,
    violationId: vid, violation: t.name, category: t.category, points: t.points, description, reporter, status: "Aktif",
  };
};

const records: ViolationRecord[] = [
  rec(1, 40, "2024010", "Yusuf Rahman", "Pusat", "V08", "Ditemukan HP saat razia kamar Asrama 1 - K.04"),
  rec(2, 31, "2024010", "Yusuf Rahman", "Pusat", "V07", "Keluar ke warung depan tanpa izin musyrif"),
  rec(3, 20, "2024010", "Yusuf Rahman", "Pusat", "V06", "Tidak masuk kelas Nahwu jam ke-3"),
  rec(4, 6, "2024010", "Yusuf Rahman", "Pusat", "V02", "Tidak hadir apel malam"),
  rec(5, 25, "2024026", "Hasan Basri", "Pusat", "V01", "Terlambat shalat Subuh"),
  rec(6, 12, "2024026", "Hasan Basri", "Pusat", "V01", "Terlambat shalat Isya"),
  rec(7, 3, "2024026", "Hasan Basri", "Pusat", "V05", "Membawa mi instan ke kamar"),
  rec(8, 18, "2024003", "Muhammad Rizki", "Cabang 1", "V10", "Berkelahi dengan teman sekamar", "Ust. Fadil"),
  rec(9, 2, "2024003", "Muhammad Rizki", "Cabang 1", "V09", "Kembali dari izin pulang terlambat 1 hari", "Ust. Fadil"),
  rec(10, 9, "2024012", "Bilal Hakim", "Cabang 2", "V03", "Tidak memakai peci saat KBM", "Ust. Rahmat"),
  rec(11, 15, "2024014", "Hamzah Ridwan", "Cabang 1", "V04", "Kamar berantakan saat inspeksi", "Ust. Fadil"),
  rec(12, 1, "2024031", "Muhammad Azzam Ridwan", "Pusat", "V01", "Terlambat shalat Ashar"),
];

const letters: WarningLetter[] = [
  {
    id: "SP-001", number: "001/SP1/KSN/2026", nis: "2024010", student: "Yusuf Rahman", branch: "Pusat",
    level: "SP1", points: 60, issuedAt: dayOffset(-31), issuedBy: "Ustadz Hamid", notifiedGuardian: true,
  },
  {
    id: "SP-002", number: "002/SP1/KSN/2026", nis: "2024003", student: "Muhammad Rizki", branch: "Cabang 1",
    level: "SP1", points: 75, issuedAt: dayOffset(-18), issuedBy: "Ust. Fadil", notifiedGuardian: true,
  },
];

export const violationTypeStore = createStore<ViolationType[]>("violation_types", violationCatalog);
export const violationStore = createStore<ViolationRecord[]>("violations", records);
export const warningLetterStore = createStore<WarningLetter[]>("warning_letters", letters);
export const thresholdStore = createStore<DisciplineThresholds>("discipline_thresholds", DEFAULT_THRESHOLDS);
