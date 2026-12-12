/**
 * Master data and website content moved off the pages in batch 3: classes, subjects, rooms, inventory, wali,
 * grades, payments, expenses, savings, branches, user accounts, news, gallery, contact info, contact messages and
 * PSB registrations. Each store loads from and saves to the API (see src/lib/collections.ts for who may do what);
 * the arrays below are only the starting data imported by `npm run db:seed:data`.
 */
import { normalizeSemester } from "@/lib/semesters";
import { useMemo } from "react";
import { createStore, useStore } from "@/lib/store";
import { computeBalance } from "@/lib/finance";
import { HERO_ASSETS, resolveHeroImage } from "@/data/heroData";
import { mockBranches, mockRooms, mockStudents } from "@/data/mockData";
import { paymentSeed } from "@/data/financeData";
import type { UserRole } from "@/types/auth";

import galleryQuran from "@/assets/gallery-quran.jpg";
import heroPesantren from "@/assets/hero-pesantren.jpg";
import galleryClassroom from "@/assets/gallery-classroom.jpg";
import galleryMosque from "@/assets/gallery-mosque.jpg";
import gallerySports from "@/assets/gallery-sports.jpg";
import galleryDormitory from "@/assets/gallery-dormitory.jpg";

/** Branch of a santri by name (seed rows reference santri by name). */
const branchOfName = (name: string) => mockStudents.find((s) => s.name === name.trim())?.branch ?? "Pusat";
const nisOfName = (name: string) => mockStudents.find((s) => s.name === name.trim())?.nis ?? "";
/** Bundled image URL → stored `asset:<key>` reference. */
const assetRef = (src: string) => {
  const key = Object.entries(HERO_ASSETS).find(([, a]) => a.src === src)?.[0];
  return key ? `asset:${key}` : src;
};
const MONTHS: Record<string, string> = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", Mei: "05", May: "05", Jun: "06", Jul: "07", Agu: "08", Aug: "08", Sep: "09", Okt: "10", Oct: "10", Nov: "11", Des: "12", Dec: "12" };
/** "5 Mar 2026" → "2026-03-05". */
const isoDate = (d: string) => {
  const m = d.match(/^(d{1,2}) (w{3}) (d{4})$/);
  return m ? `${m[3]}-${MONTHS[m[2]] ?? "01"}-${m[1].padStart(2, "0")}` : d;
};

// ─── Starting data ───

const classSeed = [
  { id: "CLS001", name: "X-A", branch: "Pusat", level: "X", year: "2024/2025", teacher: "Ust. Ahmad Syafii", students: 30, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-11 10:00" },
  { id: "CLS002", name: "X-B", branch: "Pusat", level: "X", year: "2024/2025", teacher: "Ust. Muhammad Ali", students: 28, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-10 14:30" },
  { id: "CLS003", name: "X-C", branch: "Cabang 2", level: "X", year: "2024/2025", teacher: "Ustz. Fatimah", students: 25, lastModifiedBy: "Ustz. Fatimah", lastModifiedAt: "2026-03-09 09:15" },
  { id: "CLS004", name: "XI-A", branch: "Pusat", level: "XI", year: "2024/2025", teacher: "Ust. Ibrahim", students: 32, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-08 16:45" },
  { id: "CLS005", name: "XI-B", branch: "Cabang 2", level: "XI", year: "2024/2025", teacher: "Ust. Hasan", students: 27, lastModifiedBy: "Ust. Hasan", lastModifiedAt: "2026-03-07 11:00" },
  { id: "CLS006", name: "XII-A", branch: "Pusat", level: "XII", year: "2024/2025", teacher: "Ust. Yusuf", students: 30, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-06 08:20" },
  { id: "CLS007", name: "XII-B", branch: "Pusat", level: "XII", year: "2024/2025", teacher: "Ustz. Aisyah", students: 29, lastModifiedBy: "Ustz. Aisyah", lastModifiedAt: "2026-03-05 13:10" },
  { id: "CLS008", name: "X-A", branch: "Cabang 1", level: "X", year: "2024/2025", teacher: "Ust. Bilal", students: 26, lastModifiedBy: "Ust. Bilal", lastModifiedAt: "2026-03-04 10:30" },
  { id: "CLS009", name: "X-B", branch: "Cabang 1", level: "X", year: "2024/2025", teacher: "Ustz. Maryam", students: 24, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-03 15:00" },
  { id: "CLS010", name: "XI-A", branch: "Cabang 1", level: "XI", year: "2024/2025", teacher: "Ust. Ridwan", students: 28, lastModifiedBy: "Ust. Ridwan", lastModifiedAt: "2026-03-02 09:45" },
  { id: "CLS011", name: "XI-A", branch: "Cabang 2", level: "XI", year: "2024/2025", teacher: "Ust. Salman", students: 26, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-01 14:00" },
  { id: "CLS012", name: "XII-A", branch: "Cabang 1", level: "XII", year: "2024/2025", teacher: "Ustz. Hafsa", students: 22, lastModifiedBy: "Ustz. Hafsa", lastModifiedAt: "2026-02-28 11:30" },
  { id: "CLS013", name: "X-A", branch: "Pusat", level: "X", year: "2023/2024", teacher: "Ust. Ahmad Syafii", students: 31, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-02-27 16:15" },
  { id: "CLS014", name: "XII-A", branch: "Cabang 2", level: "XII", year: "2024/2025", teacher: "Ust. Zubair", students: 20, lastModifiedBy: "Ust. Zubair", lastModifiedAt: "2026-02-26 08:00" },
];

const subjectSeed = [
  { id: "SBJ001", code: "FQH", name: "Fiqih", category: "Agama", hoursPerWeek: 4, lastModifiedBy: "Ust. Ahmad Syafii", lastModifiedAt: "2026-03-10 14:30" },
  { id: "SBJ002", code: "AQD", name: "Aqidah Akhlak", category: "Agama", hoursPerWeek: 3, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-09 09:15" },
  { id: "SBJ003", code: "QRN", name: "Al-Quran & Tajwid", category: "Agama", hoursPerWeek: 6, lastModifiedBy: "Ust. Ahmad Syafii", lastModifiedAt: "2026-03-08 16:45" },
  { id: "SBJ004", code: "HDT", name: "Hadits", category: "Agama", hoursPerWeek: 3, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-07 11:00" },
  { id: "SBJ005", code: "MTK", name: "Matematika", category: "Umum", hoursPerWeek: 4, lastModifiedBy: "Ustz. Fatimah", lastModifiedAt: "2026-03-06 08:20" },
  { id: "SBJ006", code: "IPA", name: "Ilmu Pengetahuan Alam", category: "Umum", hoursPerWeek: 4, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-05 13:10" },
  { id: "SBJ007", code: "BIN", name: "Bahasa Indonesia", category: "Umum", hoursPerWeek: 3, lastModifiedBy: "Ust. Ibrahim", lastModifiedAt: "2026-03-04 10:30" },
  { id: "SBJ008", code: "BAR", name: "Bahasa Arab", category: "Bahasa", hoursPerWeek: 4, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-03 15:00" },
  { id: "SBJ009", code: "BIG", name: "Bahasa Inggris", category: "Bahasa", hoursPerWeek: 3, lastModifiedBy: "Ustz. Aisyah", lastModifiedAt: "2026-03-02 09:45" },
  { id: "SBJ010", code: "SKI", name: "Sejarah Kebudayaan Islam", category: "Agama", hoursPerWeek: 2, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-03-01 14:00" },
  { id: "SBJ011", code: "IPS", name: "Ilmu Pengetahuan Sosial", category: "Umum", hoursPerWeek: 3, lastModifiedBy: "Ust. Hasan", lastModifiedAt: "2026-02-28 11:30" },
  { id: "SBJ012", code: "PKN", name: "Pendidikan Kewarganegaraan", category: "Umum", hoursPerWeek: 2, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-02-27 16:15" },
  { id: "SBJ013", code: "TIK", name: "Teknologi Informasi", category: "Umum", hoursPerWeek: 2, lastModifiedBy: "Ust. Ridwan", lastModifiedAt: "2026-02-26 08:00" },
  { id: "SBJ014", code: "NHW", name: "Nahwu Shorof", category: "Bahasa", hoursPerWeek: 4, lastModifiedBy: "Admin Pusat", lastModifiedAt: "2026-02-25 13:45" },
];

const expenseSeed = [
  { id: "EXP001", category: "Konsumsi", description: "Belanja bahan makanan minggu 1", amount: 2500000, date: "2026-03-06", branch: "Pusat", operator: "Admin Pusat", operatorAt: "2026-03-06 08:30" },
  { id: "EXP002", category: "Asrama", description: "Perbaikan atap asrama 2", amount: 5000000, date: "2026-03-04", branch: "Pusat", operator: "Ust. Hasan", operatorAt: "2026-03-04 10:00" },
  { id: "EXP003", category: "Konsumsi", description: "Gas dan bumbu dapur", amount: 800000, date: "2026-03-05", branch: "Pusat", operator: "Admin Pusat", operatorAt: "2026-03-05 09:15" },
  { id: "EXP004", category: "Pendidikan", description: "Fotokopi materi ujian", amount: 350000, date: "2026-03-03", branch: "Cabang 1", operator: "Admin Cabang 1", operatorAt: "2026-03-03 14:00" },
  { id: "EXP005", category: "Listrik & Air", description: "Tagihan listrik Maret", amount: 4200000, date: "2026-03-01", branch: "Pusat", operator: "Bendahara", operatorAt: "2026-03-01 11:30" },
  { id: "EXP006", category: "Konsumsi", description: "Belanja bahan makanan minggu 1", amount: 1800000, date: "2026-03-06", branch: "Cabang 1", operator: "Admin Cabang 1", operatorAt: "2026-03-06 07:45" },
  { id: "EXP007", category: "Transport", description: "BBM kendaraan operasional", amount: 600000, date: "2026-03-02", branch: "Pusat", operator: "Admin Pusat", operatorAt: "2026-03-02 16:20" },
  { id: "EXP008", category: "Asrama", description: "Beli kasur baru (5 unit)", amount: 3500000, date: "2026-03-07", branch: "Cabang 2", operator: "Admin Cabang 2", operatorAt: "2026-03-07 10:45" },
  { id: "EXP009", category: "Pendidikan", description: "Pembelian buku referensi guru", amount: 1200000, date: "2026-03-08", branch: "Pusat", operator: "Ust. Ahmad", operatorAt: "2026-03-08 13:00" },
  { id: "EXP010", category: "Listrik & Air", description: "Tagihan air PDAM Maret", amount: 1500000, date: "2026-03-01", branch: "Pusat", operator: "Bendahara", operatorAt: "2026-03-01 11:45" },
  { id: "EXP011", category: "Konsumsi", description: "Belanja bahan makanan minggu 2", amount: 2300000, date: "2026-03-13", branch: "Pusat", operator: "Admin Pusat", operatorAt: "2026-03-13 08:00" },
  { id: "EXP012", category: "Transport", description: "Sewa bus study tour", amount: 3000000, date: "2026-03-10", branch: "Cabang 1", operator: "Admin Cabang 1", operatorAt: "2026-03-10 09:30" },
  { id: "EXP013", category: "Asrama", description: "Cat ulang asrama putri", amount: 2800000, date: "2026-03-09", branch: "Cabang 2", operator: "Admin Cabang 2", operatorAt: "2026-03-09 14:15" },
  { id: "EXP014", category: "Listrik & Air", description: "Tagihan listrik Maret", amount: 2100000, date: "2026-03-01", branch: "Cabang 1", operator: "Admin Cabang 1", operatorAt: "2026-03-01 12:00" },
  { id: "EXP015", category: "Konsumsi", description: "Snack acara wisuda tahfidz", amount: 950000, date: "2026-03-12", branch: "Pusat", operator: "Admin Pusat", operatorAt: "2026-03-12 15:30" },
];

const inventorySeed = [
  { id: "INV001", code: "INV-001", name: "Kasur Single", category: "Furniture", quantity: 50, condition: "Baik", location: "Asrama 1", branch: "Pusat" },
  { id: "INV002", code: "INV-002", name: "Lemari Pakaian", category: "Furniture", quantity: 48, condition: "Baik", location: "Asrama 1", branch: "Pusat" },
  { id: "INV003", code: "INV-003", name: "Meja Belajar", category: "Furniture", quantity: 40, condition: "Baik", location: "Asrama 2", branch: "Pusat" },
  { id: "INV004", code: "INV-004", name: "Al-Quran", category: "Buku", quantity: 200, condition: "Baik", location: "Perpustakaan", branch: "Pusat" },
  { id: "INV005", code: "INV-005", name: "Kitab Kuning", category: "Buku", quantity: 150, condition: "Baik", location: "Perpustakaan", branch: "Pusat" },
  { id: "INV006", code: "INV-006", name: "Kipas Angin", category: "Elektronik", quantity: 30, condition: "Sebagian Rusak", location: "Asrama 1-4", branch: "Pusat" },
  { id: "INV007", code: "INV-007", name: "Proyektor", category: "Elektronik", quantity: 5, condition: "Baik", location: "Ruang Kelas", branch: "Pusat" },
  { id: "INV008", code: "INV-008", name: "Sajadah", category: "Ibadah", quantity: 100, condition: "Baik", location: "Musholla", branch: "Pusat" },
  { id: "INV009", code: "INV-009", name: "Papan Tulis", category: "Furniture", quantity: 20, condition: "Baik", location: "Ruang Kelas", branch: "Pusat" },
  { id: "INV010", code: "INV-010", name: "Kursi Lipat", category: "Furniture", quantity: 60, condition: "Sebagian Rusak", location: "Aula", branch: "Pusat" },
  { id: "INV011", code: "INV-011", name: "Dispenser", category: "Elektronik", quantity: 12, condition: "Baik", location: "Asrama 1-4", branch: "Pusat" },
  { id: "INV012", code: "INV-012", name: "Mukena", category: "Ibadah", quantity: 50, condition: "Baik", location: "Musholla", branch: "Pusat" },
  { id: "INV013", code: "INV-013", name: "Buku Pelajaran Umum", category: "Buku", quantity: 300, condition: "Baik", location: "Perpustakaan", branch: "Pusat" },
  { id: "INV014", code: "INV-014", name: "Sound System", category: "Elektronik", quantity: 3, condition: "Rusak", location: "Aula", branch: "Pusat" },
];

const guardianSeed = [
  { id: "WL001", name: "Hasan Abdullah", phone: "081234567890", email: "hasan@email.com", address: "Bandung", children: "Ahmad Fauzi" },
  { id: "WL002", name: "Aminah Sari", phone: "081298765432", email: "aminah@email.com", address: "Garut", children: "Siti Aisyah" },
  { id: "WL003", name: "Rizki Pratama", phone: "081345678901", email: "rizki.p@email.com", address: "Bandung", children: "Muhammad Rizki" },
  { id: "WL004", name: "Fatimah Wati", phone: "081456789012", email: "fatimah.w@email.com", address: "Tasikmalaya", children: "Fatimah Zahra" },
  { id: "WL005", name: "Umar Bakri", phone: "081567890123", email: "umar.b@email.com", address: "Garut", children: "Umar Hadi" },
  { id: "WL006", name: "Nurul Hidayah", phone: "081678901234", email: "nurul.h@email.com", address: "Bandung", children: "Khadijah Nur" },
  { id: "WL007", name: "Mahmud Salim", phone: "081789012345", email: "mahmud.s@email.com", address: "Tasikmalaya", children: "Ibrahim Malik" },
  { id: "WL008", name: "Zahra Amalia", phone: "081890123456", email: "zahra.a@email.com", address: "Bandung", children: "Aisyah Putri" },
  { id: "WL009", name: "Syafii Hendra", phone: "081901234567", email: "syafii@email.com", address: "Garut", children: "Zainab Amira" },
  { id: "WL010", name: "Khadijah Dewi", phone: "082012345678", email: "khadijah.d@email.com", address: "Bandung", children: "Yusuf Rahman" },
  { id: "WL011", name: "Akbar Maulana", phone: "082123456789", email: "akbar.m@email.com", address: "Tasikmalaya", children: "Halimah Sadia" },
  { id: "WL012", name: "Rina Sulastri", phone: "082234567890", email: "rina.s@email.com", address: "Garut", children: "Bilal Hakim" },
  { id: "WL013", name: "Dedi Kurniawan", phone: "082345678901", email: "dedi.k@email.com", address: "Bandung", children: "Ruqayyah Hasan" },
  { id: "WL014", name: "Siti Mariam", phone: "082456789012", email: "siti.m@email.com", address: "Tasikmalaya", children: "Hamzah Ridwan" },
  { id: "WL015", name: "Lukman Hakim", phone: "082567890123", email: "lukman.h@email.com", address: "Bandung", children: "Maryam Azzahra" },
];

export interface GradeEntry {
  id: string;
  studentId: string;
  student: string;
  /** NIS of the santri (links the grade to the wali/santri portals). */
  nis?: string;
  teacher?: string;
  class: string;
  dormitory: string;
  subject: string;
  semester: string;
  type: string;
  score: number;
  grade: string;
  lastModifiedBy?: string;
  lastModifiedAt?: string;
}

const gradeSeed: GradeEntry[] = [
  // Ahmad Fauzi - X-A - Al-Farabi (8 subjects)
  { id: "G001", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Ganjil 2024", type: "Tugas", score: 82, grade: "A-" },
  { id: "G002", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Ganjil 2024", type: "UTS", score: 85, grade: "A" },
  { id: "G003", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Ganjil 2024", type: "UAS", score: 88, grade: "A" },
  { id: "G004", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Matematika", semester: "Ganjil 2024", type: "Tugas", score: 75, grade: "B+" },
  { id: "G005", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Matematika", semester: "Ganjil 2024", type: "UTS", score: 78, grade: "B+" },
  { id: "G006", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Matematika", semester: "Ganjil 2024", type: "UAS", score: 82, grade: "A-" },
  { id: "G007", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "Tugas", score: 88, grade: "A" },
  { id: "G008", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UTS", score: 90, grade: "A" },
  { id: "G009", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UAS", score: 92, grade: "A" },
  { id: "G010", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "Tugas", score: 93, grade: "A" },
  { id: "G011", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UTS", score: 95, grade: "A+" },
  { id: "G012", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UAS", score: 96, grade: "A+" },
  { id: "G013", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Ganjil 2024", type: "UTS", score: 86, grade: "A" },
  { id: "G014", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Ganjil 2024", type: "UAS", score: 88, grade: "A" },
  { id: "G015", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "IPA", semester: "Ganjil 2024", type: "Tugas", score: 80, grade: "A-" },
  { id: "G016", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "IPA", semester: "Ganjil 2024", type: "UTS", score: 77, grade: "B+" },
  { id: "G017", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "IPA", semester: "Ganjil 2024", type: "UAS", score: 81, grade: "A-" },
  { id: "G018", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Bahasa Indonesia", semester: "Ganjil 2024", type: "UTS", score: 83, grade: "A-" },
  { id: "G019", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Bahasa Indonesia", semester: "Ganjil 2024", type: "UAS", score: 85, grade: "A" },
  { id: "G020", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Bahasa Inggris", semester: "Ganjil 2024", type: "UTS", score: 79, grade: "B+" },
  { id: "G021", studentId: "S001", student: "Ahmad Fauzi", class: "X-A", dormitory: "Al-Farabi", subject: "Bahasa Inggris", semester: "Ganjil 2024", type: "UAS", score: 82, grade: "A-" },

  // Siti Aisyah - X-A - Khadijah
  { id: "G022", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Fiqih", semester: "Ganjil 2024", type: "Tugas", score: 90, grade: "A" },
  { id: "G023", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Fiqih", semester: "Ganjil 2024", type: "UTS", score: 92, grade: "A" },
  { id: "G024", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Fiqih", semester: "Ganjil 2024", type: "UAS", score: 90, grade: "A" },
  { id: "G025", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "Tugas", score: 85, grade: "A" },
  { id: "G026", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "UTS", score: 88, grade: "A" },
  { id: "G027", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "UAS", score: 91, grade: "A" },
  { id: "G028", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UTS", score: 86, grade: "A" },
  { id: "G029", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UAS", score: 89, grade: "A" },
  { id: "G030", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UTS", score: 88, grade: "A" },
  { id: "G031", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UAS", score: 91, grade: "A" },
  { id: "G032", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Hadits", semester: "Ganjil 2024", type: "UTS", score: 84, grade: "A-" },
  { id: "G033", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "Hadits", semester: "Ganjil 2024", type: "UAS", score: 87, grade: "A" },
  { id: "G034", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "IPA", semester: "Ganjil 2024", type: "Tugas", score: 91, grade: "A" },
  { id: "G035", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "IPA", semester: "Ganjil 2024", type: "UTS", score: 89, grade: "A" },
  { id: "G036", studentId: "S002", student: "Siti Aisyah", class: "X-A", dormitory: "Khadijah", subject: "IPA", semester: "Ganjil 2024", type: "UAS", score: 93, grade: "A" },

  // Muhammad Rizki - XI-A - Al-Farabi
  { id: "G037", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UTS", score: 95, grade: "A+" },
  { id: "G038", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UAS", score: 97, grade: "A+" },
  { id: "G039", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Ganjil 2024", type: "Tugas", score: 70, grade: "B" },
  { id: "G040", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Ganjil 2024", type: "UTS", score: 72, grade: "B" },
  { id: "G041", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Ganjil 2024", type: "UAS", score: 75, grade: "B+" },
  { id: "G042", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "IPA", semester: "Ganjil 2024", type: "UTS", score: 80, grade: "A-" },
  { id: "G043", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "IPA", semester: "Ganjil 2024", type: "UAS", score: 83, grade: "A-" },
  { id: "G044", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Ganjil 2024", type: "Tugas", score: 78, grade: "B+" },
  { id: "G045", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Ganjil 2024", type: "UTS", score: 80, grade: "A-" },
  { id: "G046", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Ganjil 2024", type: "UAS", score: 82, grade: "A-" },
  { id: "G047", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Matematika", semester: "Ganjil 2024", type: "UTS", score: 68, grade: "B-" },
  { id: "G048", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Matematika", semester: "Ganjil 2024", type: "UAS", score: 72, grade: "B" },
  { id: "G049", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UTS", score: 85, grade: "A" },
  { id: "G050", studentId: "S003", student: "Muhammad Rizki", class: "XI-A", dormitory: "Al-Farabi", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UAS", score: 87, grade: "A" },

  // Fatimah Zahra - XII-A - Khadijah
  { id: "G051", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Ganjil 2024", type: "Tugas", score: 78, grade: "B+" },
  { id: "G052", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Ganjil 2024", type: "UTS", score: 80, grade: "A-" },
  { id: "G053", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Ganjil 2024", type: "UAS", score: 84, grade: "A-" },
  { id: "G054", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Fiqih", semester: "Ganjil 2024", type: "UTS", score: 88, grade: "A" },
  { id: "G055", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Fiqih", semester: "Ganjil 2024", type: "UAS", score: 90, grade: "A" },
  { id: "G056", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "Tugas", score: 73, grade: "B" },
  { id: "G057", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "UTS", score: 76, grade: "B+" },
  { id: "G058", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "UAS", score: 79, grade: "B+" },
  { id: "G059", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UTS", score: 90, grade: "A" },
  { id: "G060", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UAS", score: 92, grade: "A" },
  { id: "G061", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UTS", score: 82, grade: "A-" },
  { id: "G062", studentId: "S004", student: "Fatimah Zahra", class: "XII-A", dormitory: "Khadijah", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UAS", score: 85, grade: "A" },

  // Umar Hadi - XI-B - Ibn Sina
  { id: "G063", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "IPA", semester: "Ganjil 2024", type: "Tugas", score: 62, grade: "C+" },
  { id: "G064", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "IPA", semester: "Ganjil 2024", type: "UTS", score: 65, grade: "C+" },
  { id: "G065", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "IPA", semester: "Ganjil 2024", type: "UAS", score: 70, grade: "B" },
  { id: "G066", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Matematika", semester: "Ganjil 2024", type: "Tugas", score: 58, grade: "C" },
  { id: "G067", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Matematika", semester: "Ganjil 2024", type: "UTS", score: 60, grade: "C" },
  { id: "G068", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Matematika", semester: "Ganjil 2024", type: "UAS", score: 68, grade: "B-" },
  { id: "G069", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Fiqih", semester: "Ganjil 2024", type: "UTS", score: 75, grade: "B+" },
  { id: "G070", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Fiqih", semester: "Ganjil 2024", type: "UAS", score: 78, grade: "B+" },
  { id: "G071", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "Tugas", score: 70, grade: "B" },
  { id: "G072", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UTS", score: 72, grade: "B" },
  { id: "G073", studentId: "S005", student: "Umar Hadi", class: "XI-B", dormitory: "Ibn Sina", subject: "Bahasa Arab", semester: "Ganjil 2024", type: "UAS", score: 74, grade: "B" },

  // Khadijah Nur - X-B - Khadijah
  { id: "G074", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "Tugas", score: 88, grade: "A" },
  { id: "G075", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "UTS", score: 90, grade: "A" },
  { id: "G076", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "Matematika", semester: "Ganjil 2024", type: "UAS", score: 93, grade: "A" },
  { id: "G077", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "Fiqih", semester: "Ganjil 2024", type: "UTS", score: 87, grade: "A" },
  { id: "G078", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "Fiqih", semester: "Ganjil 2024", type: "UAS", score: 89, grade: "A" },
  { id: "G079", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "IPA", semester: "Ganjil 2024", type: "Tugas", score: 92, grade: "A" },
  { id: "G080", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "IPA", semester: "Ganjil 2024", type: "UTS", score: 90, grade: "A" },
  { id: "G081", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "IPA", semester: "Ganjil 2024", type: "UAS", score: 94, grade: "A" },
  { id: "G082", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Ganjil 2024", type: "UTS", score: 85, grade: "A" },
  { id: "G083", studentId: "S006", student: "Khadijah Nur", class: "X-B", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Ganjil 2024", type: "UAS", score: 88, grade: "A" },

  // Ibrahim Malik - XII-B - Ibn Sina
  { id: "G084", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Fiqih", semester: "Ganjil 2024", type: "Tugas", score: 85, grade: "A" },
  { id: "G085", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Fiqih", semester: "Ganjil 2024", type: "UTS", score: 87, grade: "A" },
  { id: "G086", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Fiqih", semester: "Ganjil 2024", type: "UAS", score: 85, grade: "A" },
  { id: "G087", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Hadits", semester: "Ganjil 2024", type: "UTS", score: 82, grade: "A-" },
  { id: "G088", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Hadits", semester: "Ganjil 2024", type: "UAS", score: 80, grade: "A-" },
  { id: "G089", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UTS", score: 88, grade: "A" },
  { id: "G090", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Al-Quran & Tajwid", semester: "Ganjil 2024", type: "UAS", score: 90, grade: "A" },
  { id: "G091", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Matematika", semester: "Ganjil 2024", type: "Tugas", score: 74, grade: "B" },
  { id: "G092", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Matematika", semester: "Ganjil 2024", type: "UTS", score: 76, grade: "B+" },
  { id: "G093", studentId: "S007", student: "Ibrahim Malik", class: "XII-B", dormitory: "Ibn Sina", subject: "Matematika", semester: "Ganjil 2024", type: "UAS", score: 78, grade: "B+" },

  // Aisyah Putri - X-C - Khadijah (Genap)
  { id: "G094", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Bahasa Arab", semester: "Genap 2024", type: "Tugas", score: 74, grade: "B" },
  { id: "G095", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Bahasa Arab", semester: "Genap 2024", type: "UTS", score: 76, grade: "B+" },
  { id: "G096", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Bahasa Arab", semester: "Genap 2024", type: "UAS", score: 80, grade: "A-" },
  { id: "G097", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Fiqih", semester: "Genap 2024", type: "UTS", score: 84, grade: "A-" },
  { id: "G098", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Fiqih", semester: "Genap 2024", type: "UAS", score: 86, grade: "A" },
  { id: "G099", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Matematika", semester: "Genap 2024", type: "Tugas", score: 78, grade: "B+" },
  { id: "G100", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Matematika", semester: "Genap 2024", type: "UTS", score: 80, grade: "A-" },
  { id: "G101", studentId: "S008", student: "Aisyah Putri", class: "X-C", dormitory: "Khadijah", subject: "Matematika", semester: "Genap 2024", type: "UAS", score: 83, grade: "A-" },

  // Zainab Amira - XI-A - Khadijah (Genap)
  { id: "G102", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Matematika", semester: "Genap 2024", type: "Tugas", score: 80, grade: "A-" },
  { id: "G103", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Matematika", semester: "Genap 2024", type: "UTS", score: 82, grade: "A-" },
  { id: "G104", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Matematika", semester: "Genap 2024", type: "UAS", score: 85, grade: "A" },
  { id: "G105", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Genap 2024", type: "Tugas", score: 76, grade: "B+" },
  { id: "G106", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Genap 2024", type: "UTS", score: 78, grade: "B+" },
  { id: "G107", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Bahasa Inggris", semester: "Genap 2024", type: "UAS", score: 81, grade: "A-" },
  { id: "G108", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Fiqih", semester: "Genap 2024", type: "UTS", score: 86, grade: "A" },
  { id: "G109", studentId: "S009", student: "Zainab Amira", class: "XI-A", dormitory: "Khadijah", subject: "Fiqih", semester: "Genap 2024", type: "UAS", score: 88, grade: "A" },

  // Bilal Hakim - XI-B - Al-Farabi (Genap)
  { id: "G110", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Genap 2024", type: "Tugas", score: 92, grade: "A" },
  { id: "G111", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Genap 2024", type: "UTS", score: 94, grade: "A+" },
  { id: "G112", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Genap 2024", type: "UAS", score: 96, grade: "A+" },
  { id: "G113", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Hadits", semester: "Genap 2024", type: "Tugas", score: 86, grade: "A" },
  { id: "G114", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Hadits", semester: "Genap 2024", type: "UTS", score: 88, grade: "A" },
  { id: "G115", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Hadits", semester: "Genap 2024", type: "UAS", score: 90, grade: "A" },
  { id: "G116", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Genap 2024", type: "UTS", score: 84, grade: "A-" },
  { id: "G117", studentId: "S010", student: "Bilal Hakim", class: "XI-B", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Genap 2024", type: "UAS", score: 86, grade: "A" },

  // Yusuf Rahman - XII-A - Al-Farabi (Genap)
  { id: "G118", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Genap 2024", type: "Praktik", score: 90, grade: "A" },
  { id: "G119", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Genap 2024", type: "UTS", score: 91, grade: "A" },
  { id: "G120", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Hadits", semester: "Genap 2024", type: "UAS", score: 93, grade: "A" },
  { id: "G121", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Genap 2024", type: "UTS", score: 86, grade: "A" },
  { id: "G122", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Fiqih", semester: "Genap 2024", type: "UAS", score: 88, grade: "A" },
  { id: "G123", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Genap 2024", type: "Praktik", score: 94, grade: "A+" },
  { id: "G124", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Genap 2024", type: "UTS", score: 92, grade: "A" },
  { id: "G125", studentId: "S011", student: "Yusuf Rahman", class: "XII-A", dormitory: "Al-Farabi", subject: "Al-Quran & Tajwid", semester: "Genap 2024", type: "UAS", score: 95, grade: "A+" },
];

export interface SavingsStudent {
  id: string;
  name: string;
  nis: string;
  class: string;
  balance: number;
  transactions: SavingsTransaction[];
  branch?: string;
}

export interface SavingsTransaction {
  id: string;
  date: string;
  description: string;
  type: "deposit" | "withdraw";
  amount: number;
  operator?: string;
}


const txData = (txs: { id: string; date: string; description: string; type: "deposit" | "withdraw"; amount: number; operator?: string }[]) => txs;

const savingsSeed: SavingsStudent[] = [
  {
    id: "S001", name: "Ahmad Fauzi", nis: "2024.001", class: "10 IPA-A",
    balance: 0,
    transactions: txData([
      { id: "T1", date: "2026-03-10", description: "Setoran dari wali", type: "deposit", amount: 200000, operator: "Admin Pusat" },
      { id: "T2", date: "2026-03-05", description: "Penarikan jajan mingguan", type: "withdraw", amount: 50000, operator: "Ust. Hasan" },
      { id: "T3", date: "2026-03-01", description: "Setoran dari wali", type: "deposit", amount: 300000, operator: "Admin Pusat" },
      { id: "T4", date: "2026-02-20", description: "Setoran dari wali", type: "deposit", amount: 100000, operator: "Admin Pusat" },
      { id: "T5", date: "2026-02-10", description: "Penarikan jajan mingguan", type: "withdraw", amount: 50000, operator: "Ust. Hasan" },
    ]),
  },
  {
    id: "S002", name: "Siti Aisyah", nis: "2024.002", class: "10 IPA-A",
    balance: 0,
    transactions: txData([
      { id: "T6", date: "2026-03-08", description: "Setoran dari wali", type: "deposit", amount: 500000, operator: "Admin Pusat" },
      { id: "T7", date: "2026-03-02", description: "Setoran dari wali", type: "deposit", amount: 250000, operator: "Admin Pusat" },
    ]),
  },
  {
    id: "S003", name: "Muhammad Rizki", nis: "2024.003", class: "10 IPA-B",
    balance: 0,
    transactions: txData([
      { id: "T8", date: "2026-03-07", description: "Setoran dari wali", type: "deposit", amount: 150000, operator: "Admin Pusat" },
      { id: "T9", date: "2026-03-04", description: "Penarikan jajan mingguan", type: "withdraw", amount: 30000, operator: "Ust. Ahmad" },
      { id: "T10", date: "2026-03-01", description: "Setoran dari wali", type: "deposit", amount: 200000, operator: "Admin Pusat" },
    ]),
  },
  {
    id: "S004", name: "Fatimah Zahra", nis: "2024.004", class: "10 IPS-A",
    balance: 0,
    transactions: txData([
      { id: "T11", date: "2026-03-06", description: "Setoran dari wali", type: "deposit", amount: 1000000, operator: "Admin Pusat" },
      { id: "T12", date: "2026-03-03", description: "Penarikan jajan mingguan", type: "withdraw", amount: 200000, operator: "Ust. Hasan" },
      { id: "T13", date: "2026-02-28", description: "Setoran dari wali", type: "deposit", amount: 400000, operator: "Admin Pusat" },
    ]),
  },
  {
    id: "S005", name: "Khadijah Nur", nis: "2024.005", class: "10 IPS-A",
    balance: 0,
    transactions: txData([
      { id: "T14", date: "2026-03-04", description: "Setoran dari wali", type: "deposit", amount: 180000, operator: "Admin Pusat" },
    ]),
  },
  {
    id: "S006", name: "Yusuf Rahman", nis: "2024.006", class: "11 IPA-A",
    balance: 0,
    transactions: txData([
      { id: "T15", date: "2026-03-08", description: "Setoran dari wali", type: "deposit", amount: 400000, operator: "Admin Pusat" },
      { id: "T16", date: "2026-03-05", description: "Penarikan jajan mingguan", type: "withdraw", amount: 80000, operator: "Ust. Ahmad" },
      { id: "T17", date: "2026-03-02", description: "Setoran dari wali", type: "deposit", amount: 300000, operator: "Admin Pusat" },
    ]),
  },
].map(s => ({ ...s, balance: computeBalance(s.transactions) }));

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  date: string;
  status: "Belum Dibaca" | "Dibaca";
}

const contactMessageSeed: ContactMessage[] = [
  { id: "M001", name: "Ahmad Fadillah", email: "ahmad@email.com", phone: "081234567890", subject: "Informasi Pendaftaran", message: "Assalamu'alaikum, saya ingin bertanya mengenai pendaftaran santri baru untuk tahun ajaran 2026/2027. Apakah masih ada kuota untuk jenjang MTs? Mohon informasi lengkap mengenai persyaratan dan biaya pendaftaran. Jazakallahu khairan.", date: "2026-03-08", status: "Belum Dibaca" },
  { id: "M002", name: "Siti Nurhaliza", email: "siti.nur@email.com", phone: "087654321098", subject: "Kunjungan Pesantren", message: "Assalamu'alaikum, kami sekeluarga ingin berkunjung ke pesantren untuk melihat langsung fasilitas dan kegiatan santri. Apakah ada jadwal kunjungan yang bisa kami ikuti? Terima kasih.", date: "2026-03-07", status: "Belum Dibaca" },
  { id: "M003", name: "H. Ridwan Kamil", email: "ridwan@email.com", phone: "085678901234", subject: "Kerja Sama Pendidikan", message: "Assalamu'alaikum, saya dari Yayasan Pendidikan Amanah ingin menawarkan kerja sama dalam bidang pengembangan kurikulum digital. Mohon bisa dihubungkan dengan pihak yang berwenang. Wassalam.", date: "2026-03-06", status: "Dibaca" },
  { id: "M004", name: "Fatimah Zahra", email: "fatimah.z@email.com", phone: "089012345678", subject: "Beasiswa Santri", message: "Assalamu'alaikum, apakah pesantren menyediakan program beasiswa untuk santri kurang mampu? Anak saya berprestasi di sekolah dan ingin melanjutkan pendidikan di pesantren. Mohon informasinya.", date: "2026-03-05", status: "Dibaca" },
  { id: "M005", name: "Usman Hakim", email: "usman.h@email.com", phone: "081345678901", subject: "Program Tahfidz", message: "Assalamu'alaikum, saya ingin mengetahui lebih detail tentang program tahfidz Al-Qur'an di pesantren. Berapa lama waktu yang dibutuhkan untuk menyelesaikan hafalan 30 juz? Syukron.", date: "2026-03-04", status: "Dibaca" },
  { id: "M006", name: "Aisyah Putri", email: "aisyah@email.com", phone: "082456789012", subject: "Fasilitas Asrama Putri", message: "Assalamu'alaikum, saya ingin bertanya mengenai fasilitas asrama putri. Apakah sudah tersedia asrama baru yang ber-AC? Mohon informasinya. Terima kasih.", date: "2026-03-03", status: "Belum Dibaca" },
  { id: "M007", name: "Bambang Sutrisno", email: "bambang.s@email.com", phone: "081567890123", subject: "Informasi Pendaftaran", message: "Assalamu'alaikum, saya ingin mendaftarkan anak saya ke pesantren. Kapan periode pendaftaran gelombang kedua dibuka? Terima kasih.", date: "2026-03-02", status: "Belum Dibaca" },
  { id: "M008", name: "Dewi Rahmawati", email: "dewi.r@email.com", phone: "082678901234", subject: "Kerja Sama Pendidikan", message: "Assalamu'alaikum, kami dari penerbit buku ingin menawarkan kerjasama pengadaan buku kurikulum terbaru. Mohon bisa dijadwalkan pertemuan.", date: "2026-03-01", status: "Dibaca" },
  { id: "M009", name: "Lukman Hakim", email: "lukman@email.com", phone: "083789012345", subject: "Program Tahfidz", message: "Assalamu'alaikum, anak saya sudah hafal 10 juz. Apakah ada program akselerasi tahfidz di pesantren ini?", date: "2026-02-28", status: "Dibaca" },
  { id: "M010", name: "Nurjanah", email: "nurjanah@email.com", phone: "084890123456", subject: "Beasiswa Santri", message: "Assalamu'alaikum, kami dari daerah terpencil. Apakah ada beasiswa penuh untuk santri yatim? Mohon informasinya.", date: "2026-02-27", status: "Belum Dibaca" },
  { id: "M011", name: "Rudi Hartono", email: "rudi.h@email.com", phone: "085901234567", subject: "Kunjungan Pesantren", message: "Assalamu'alaikum, rombongan dari masjid kami ingin berkunjung dan study banding. Bisa untuk 20 orang?", date: "2026-02-25", status: "Dibaca" },
  { id: "M012", name: "Sari Mulyani", email: "sari.m@email.com", phone: "086012345678", subject: "Fasilitas Asrama Putri", message: "Assalamu'alaikum, apakah ada fasilitas laundry dan kantin khusus di asrama putri? Terima kasih.", date: "2026-02-23", status: "Dibaca" },
];

export interface ContactInfo {
  id: string;
  type: string;
  label: string;
  value: string;
  icon: string;
  isActive: string;
}

const contactInfoSeed: ContactInfo[] = [
  { id: "C001", type: "Alamat", label: "Alamat Pesantren", value: "Jl. Pondok Pesantren No. 123, Kec. Cikarang, Kabupaten Bekasi, Jawa Barat 17530", icon: "MapPin", isActive: "Aktif" },
  { id: "C002", type: "Telepon", label: "Telepon Kantor", value: "(021) 8888-1234", icon: "Phone", isActive: "Aktif" },
  { id: "C003", type: "WhatsApp", label: "WhatsApp Pendaftaran", value: "+62 812-3456-7890", icon: "Phone", isActive: "Aktif" },
  { id: "C004", type: "Email", label: "Email Resmi", value: "info@alhikmah.sch.id", icon: "Mail", isActive: "Aktif" },
  { id: "C005", type: "Jam Operasional", label: "Jam Kerja", value: "Senin–Sabtu: 07.00–16.00 WIB", icon: "Clock", isActive: "Aktif" },
  { id: "C006", type: "Media Sosial", label: "Instagram", value: "@pesantren.alhikmah", icon: "Globe", isActive: "Aktif" },
  { id: "C007", type: "Media Sosial", label: "YouTube", value: "Pesantren Al-Hikmah Official", icon: "Globe", isActive: "Nonaktif" },
  { id: "C008", type: "Telepon", label: "Telepon Asrama Putra", value: "(021) 8888-5678", icon: "Phone", isActive: "Aktif" },
  { id: "C009", type: "WhatsApp", label: "WhatsApp Informasi Umum", value: "+62 813-4567-8901", icon: "Phone", isActive: "Aktif" },
  { id: "C010", type: "Email", label: "Email Akademik", value: "akademik@alhikmah.sch.id", icon: "Mail", isActive: "Aktif" },
  { id: "C011", type: "Media Sosial", label: "Facebook", value: "Pesantren Al-Hikmah", icon: "Globe", isActive: "Aktif" },
  { id: "C012", type: "Media Sosial", label: "TikTok", value: "@alhikmah.pesantren", icon: "Globe", isActive: "Nonaktif" },
];

export interface RegistrationItem {
  id: string;
  studentName: string;
  program: string;
  wave: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail: string;
  prevSchool: string;
  gender: string;
  status: string;
  testScore: number;
  registeredAt: string;
  birthDate: string;
  address: string;
  documents: { name: string; uploaded: boolean }[];
  notes: string;
  paymentStatus: "Lunas" | "Belum Bayar" | "Cicilan";
}

const registrationSeed: RegistrationItem[] = [
  { id: "PSB-2026-0001", studentName: "Ahmad Fathir Rahman", program: "Tahfidz Al-Qur'an", wave: "Gelombang 1", guardianName: "H. Rahman Fauzi", guardianPhone: "081234567890", guardianEmail: "rahman@email.com", prevSchool: "SDN 1 Bekasi", gender: "L", status: "Lulus Seleksi", testScore: 88, registeredAt: "2026-01-15", birthDate: "2014-03-12", address: "Jl. Masjid Al-Ikhlas No.5, Bekasi", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: true }], notes: "Hafalan 5 juz", paymentStatus: "Lunas" },
  { id: "PSB-2026-0002", studentName: "Siti Aisyah Putri", program: "Reguler", wave: "Gelombang 1", guardianName: "Hj. Nurul Hidayah", guardianPhone: "081298765432", guardianEmail: "nurul@email.com", prevSchool: "SD Al-Azhar Cikarang", gender: "P", status: "Lulus Seleksi", testScore: 92, registeredAt: "2026-01-18", birthDate: "2014-07-22", address: "Perum. Graha Indah Blok C-12, Cikarang", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: true }], notes: "", paymentStatus: "Lunas" },
  { id: "PSB-2026-0003", studentName: "Muhammad Rizki Aditya", program: "Bilingual", wave: "Gelombang 1", guardianName: "Ir. Aditya Pratama", guardianPhone: "081377889900", guardianEmail: "aditya.p@email.com", prevSchool: "SDIT Bina Ilmu", gender: "L", status: "Daftar Ulang", testScore: 85, registeredAt: "2026-01-20", birthDate: "2014-11-05", address: "Jl. Raya Bogor KM.30, Depok", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: false }], notes: "Perlu follow up foto", paymentStatus: "Cicilan" },
  { id: "PSB-2026-0004", studentName: "Fatimah Az-Zahra", program: "Tahfidz Al-Qur'an", wave: "Gelombang 1", guardianName: "Dr. Zainal Abidin", guardianPhone: "081456123789", guardianEmail: "zainal@email.com", prevSchool: "MI Al-Ikhlas", gender: "P", status: "Menunggu Tes", testScore: 0, registeredAt: "2026-02-01", birthDate: "2014-09-18", address: "Jl. KH. Ahmad Dahlan No.8, Jakarta Selatan", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: true }], notes: "", paymentStatus: "Belum Bayar" },
  { id: "PSB-2026-0005", studentName: "Abdullah Hakim", program: "STEM & Digital", wave: "Gelombang 2", guardianName: "Bambang Hakim, S.T.", guardianPhone: "081567234890", guardianEmail: "bambang.h@email.com", prevSchool: "SDN 5 Jakarta", gender: "L", status: "Verifikasi Berkas", testScore: 0, registeredAt: "2026-02-10", birthDate: "2014-06-03", address: "Jl. Sudirman No.45, Jakarta Pusat", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: false }, { name: "Foto 3x4", uploaded: false }], notes: "Rapor belum lengkap", paymentStatus: "Belum Bayar" },
  { id: "PSB-2026-0006", studentName: "Khadijah Amira", program: "Reguler", wave: "Gelombang 1", guardianName: "Siti Maryam", guardianPhone: "081678345901", guardianEmail: "maryam@email.com", prevSchool: "SD Muhammadiyah 3", gender: "P", status: "Tidak Lulus", testScore: 55, registeredAt: "2026-01-22", birthDate: "2014-12-25", address: "Jl. Nusantara No.12, Tangerang", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: true }], notes: "Nilai tes di bawah passing grade", paymentStatus: "Belum Bayar" },
  { id: "PSB-2026-0007", studentName: "Umar Faruq Hidayat", program: "Tahfidz Al-Qur'an", wave: "Gelombang 2", guardianName: "H. Hidayat, Lc.", guardianPhone: "081789456012", guardianEmail: "hidayat@email.com", prevSchool: "SDIT Harapan", gender: "L", status: "Baru Mendaftar", testScore: 0, registeredAt: "2026-03-01", birthDate: "2015-01-14", address: "Jl. Pesantren No.7, Bogor", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: false }, { name: "Rapor", uploaded: false }, { name: "Foto 3x4", uploaded: false }], notes: "", paymentStatus: "Belum Bayar" },
  { id: "PSB-2026-0008", studentName: "Zainab Safira", program: "Bilingual", wave: "Gelombang 2", guardianName: "Dra. Safira Wati", guardianPhone: "081890567123", guardianEmail: "safira.w@email.com", prevSchool: "SD Global Islamic", gender: "P", status: "Baru Mendaftar", testScore: 0, registeredAt: "2026-03-05", birthDate: "2014-04-30", address: "Jl. Internasional Raya No.3, Serpong", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: false }, { name: "Foto 3x4", uploaded: false }], notes: "", paymentStatus: "Belum Bayar" },
  { id: "PSB-2026-0009", studentName: "Bilal Ahmad Syafii", program: "Reguler", wave: "Gelombang 1", guardianName: "Ahmad Syafii, S.Ag.", guardianPhone: "081901678234", guardianEmail: "syafii@email.com", prevSchool: "MI Al-Falah", gender: "L", status: "Lulus Seleksi", testScore: 90, registeredAt: "2026-01-25", birthDate: "2014-08-09", address: "Jl. Masjid Agung No.20, Cirebon", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: true }], notes: "Prestasi juara MTQ tingkat kota", paymentStatus: "Lunas" },
  { id: "PSB-2026-0010", studentName: "Hafsa Nur Aini", program: "STEM & Digital", wave: "Gelombang 2", guardianName: "Nur Aini, M.Pd.", guardianPhone: "082012789345", guardianEmail: "nuraini@email.com", prevSchool: "SDN 2 Depok", gender: "P", status: "Verifikasi Berkas", testScore: 0, registeredAt: "2026-03-10", birthDate: "2014-10-17", address: "Jl. Margonda Raya No.55, Depok", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: false }], notes: "", paymentStatus: "Belum Bayar" },
  { id: "PSB-2026-0011", studentName: "Yusuf Iskandar", program: "Tahfidz Al-Qur'an", wave: "Gelombang 1", guardianName: "Iskandar, S.E.", guardianPhone: "082123890456", guardianEmail: "iskandar@email.com", prevSchool: "SD IT Nurul Fikri", gender: "L", status: "Daftar Ulang", testScore: 87, registeredAt: "2026-02-05", birthDate: "2014-05-21", address: "Jl. Pondok Pesantren No.14, Bandung", documents: [{ name: "Akta Kelahiran", uploaded: true }, { name: "Kartu Keluarga", uploaded: true }, { name: "Rapor", uploaded: true }, { name: "Foto 3x4", uploaded: true }], notes: "Sudah bayar DP", paymentStatus: "Cicilan" },
  { id: "PSB-2026-0012", studentName: "Maryam Azzahra", program: "Reguler", wave: "Gelombang 2", guardianName: "Hj. Azzahra", guardianPhone: "082234901567", guardianEmail: "azzahra@email.com", prevSchool: "SDN 8 Tangerang", gender: "P", status: "Baru Mendaftar", testScore: 0, registeredAt: "2026-03-12", birthDate: "2014-02-28", address: "Jl. Raya Serpong No.88, Tangerang Selatan", documents: [{ name: "Akta Kelahiran", uploaded: false }, { name: "Kartu Keluarga", uploaded: false }, { name: "Rapor", uploaded: false }, { name: "Foto 3x4", uploaded: false }], notes: "", paymentStatus: "Belum Bayar" },
];

export interface NewsItem {
  id: string;
  title: string;
  category: string;
  excerpt: string;
  imageUrl: string;
  content: string;
  date: string;
  author: string;
  readTime: string;
  status: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  description: string;
  imageUrl: string;
  status: string;
  createdAt: string;
}

const publicNewsSeed = [
  {
    id: "mtq-nasional-2026",
    title: "Pesantren Raih Juara Umum MTQ Nasional 2026",
    excerpt: "Delegasi santri berhasil meraih 5 medali emas dan 3 perak pada ajang Musabaqah Tilawatil Qur'an tingkat nasional di Makassar.",
    date: "5 Mar 2026",
    category: "Prestasi",
    image: galleryQuran,
    readTime: "3 menit",
    content: `Alhamdulillah, delegasi Pesantren Al-Hikmah berhasil menorehkan prestasi membanggakan pada ajang Musabaqah Tilawatil Qur'an (MTQ) Nasional 2026 yang diselenggarakan di Makassar, Sulawesi Selatan.

Tim yang terdiri dari 12 santri pilihan berhasil meraih 5 medali emas dan 3 medali perak di berbagai cabang lomba, termasuk Tilawah Dewasa Putra, Hifdzil Qur'an 30 Juz, Tafsir Bahasa Arab, Kaligrafi, dan Fahmil Qur'an.

"Ini adalah buah dari kerja keras dan kesungguhan para santri dalam berlatih selama berbulan-bulan. Kami bangga dengan pencapaian mereka," ujar Ustadz H. Abdul Karim, kepala bidang pembinaan tilawah pesantren.

Salah satu prestasi paling membanggakan diraih oleh Muhammad Farel, santri kelas 11, yang berhasil meraih emas di cabang Hifdzil Qur'an 30 Juz dengan predikat mumtaz (istimewa).

Keberhasilan ini menegaskan komitmen Pesantren Al-Hikmah dalam mencetak generasi penghafal dan pencinta Al-Qur'an yang berkualitas tinggi.`,
  },
  {
    id: "pendaftaran-2026-2027",
    title: "Pendaftaran Santri Baru Tahun Ajaran 2026/2027 Dibuka",
    excerpt: "Gelombang pertama pendaftaran santri baru resmi dibuka mulai 10 Maret hingga 30 April 2026 dengan kuota terbatas.",
    date: "1 Mar 2026",
    category: "Pengumuman",
    image: heroPesantren,
    readTime: "4 menit",
    content: `Pesantren Al-Hikmah dengan resmi membuka pendaftaran santri baru untuk tahun ajaran 2026/2027. Pendaftaran gelombang pertama dibuka mulai tanggal 10 Maret hingga 30 April 2026.

Kuota yang tersedia untuk gelombang pertama ini adalah sebanyak 200 santri untuk jenjang MTs (setara SMP) dan 150 santri untuk jenjang MA (setara SMA).

**Persyaratan Pendaftaran:**
- Fotokopi rapor kelas 4, 5, dan 6 SD (untuk MTs) atau kelas 7, 8, dan 9 SMP (untuk MA)
- Fotokopi akta kelahiran
- Fotokopi kartu keluarga
- Pas foto 3x4 sebanyak 4 lembar
- Surat keterangan sehat dari dokter
- Surat rekomendasi dari sekolah asal

**Tahapan Seleksi:**
1. Seleksi administrasi
2. Tes akademik (Matematika, Bahasa Indonesia, Bahasa Inggris)
3. Tes baca Al-Qur'an dan hafalan
4. Wawancara santri dan orang tua

Pendaftaran dapat dilakukan secara online melalui portal resmi pesantren atau secara langsung di kantor pendaftaran.

"Kami mengajak para orang tua untuk segera mendaftarkan putra-putrinya karena kuota sangat terbatas," ungkap panitia pendaftaran.`,
  },
  {
    id: "workshop-digital-2026",
    title: "Workshop Keterampilan Digital untuk Santri",
    excerpt: "Pesantren menggelar workshop coding dan desain grafis bekerja sama dengan komunitas teknologi lokal.",
    date: "25 Feb 2026",
    category: "Kegiatan",
    image: galleryClassroom,
    readTime: "3 menit",
    content: `Dalam upaya membekali santri dengan keterampilan yang relevan di era digital, Pesantren Al-Hikmah menggelar workshop keterampilan digital yang berlangsung selama tiga hari.

Workshop ini diikuti oleh 120 santri kelas 10 dan 11 yang dibagi menjadi dua jalur: coding dasar dan desain grafis. Acara ini bekerja sama dengan komunitas teknologi lokal dan praktisi industri.

Materi yang diajarkan meliputi dasar-dasar pemrograman web menggunakan HTML, CSS, dan JavaScript untuk jalur coding, serta penggunaan Canva dan Adobe Illustrator untuk jalur desain grafis.

"Santri zaman sekarang harus melek teknologi. Dengan keterampilan ini, mereka bisa berdakwah dengan cara yang lebih modern dan menjangkau lebih banyak orang," kata Ustadz Ridwan, koordinator kegiatan.`,
  },
  {
    id: "kunjungan-menteri-2026",
    title: "Menteri Agama Kunjungi Pesantren Al-Hikmah",
    excerpt: "Kunjungan kerja Menteri Agama RI dalam rangka meninjau program pendidikan pesantren modern.",
    date: "20 Feb 2026",
    category: "Berita",
    image: galleryMosque,
    readTime: "4 menit",
    content: `Pesantren Al-Hikmah kedatangan tamu istimewa, Menteri Agama Republik Indonesia, dalam kunjungan kerja untuk meninjau program pendidikan pesantren modern.

Dalam kunjungannya, Menteri Agama menyempatkan diri untuk berkeliling melihat fasilitas pesantren, termasuk asrama, ruang kelas, laboratorium komputer, dan masjid.

"Pesantren Al-Hikmah adalah contoh yang baik bagaimana pesantren bisa memadukan pendidikan agama dengan pendidikan umum secara seimbang. Ini adalah model yang patut ditiru oleh pesantren lain," puji Menteri Agama.

Kunjungan ini juga menjadi momentum untuk membahas rencana kerja sama antara Kementerian Agama dengan pesantren dalam pengembangan kurikulum pendidikan pesantren yang lebih komprehensif.`,
  },
  {
    id: "olimpiade-sains-2026",
    title: "Santri Raih Medali Olimpiade Sains Nasional",
    excerpt: "Dua santri berhasil meraih medali perunggu di Olimpiade Sains Nasional bidang Fisika dan Biologi.",
    date: "15 Feb 2026",
    category: "Prestasi",
    image: gallerySports,
    readTime: "3 menit",
    content: `Pesantren Al-Hikmah kembali menorehkan prestasi di bidang akademik setelah dua santrinya berhasil meraih medali perunggu di Olimpiade Sains Nasional (OSN) 2026.

Ahmad Zaki, santri kelas 11, berhasil meraih medali perunggu di bidang Fisika, sementara Fatimah Azzahra, santri kelas 12, meraih medali perunggu di bidang Biologi.

"Ini membuktikan bahwa santri pesantren juga mampu bersaing di tingkat nasional dalam bidang sains," ujar Kepala Bidang Akademik pesantren.

Kedua santri ini sebelumnya telah melalui seleksi ketat di tingkat kabupaten dan provinsi sebelum akhirnya mewakili provinsi di tingkat nasional.`,
  },
  {
    id: "renovasi-asrama-2026",
    title: "Peresmian Gedung Asrama Baru Putri",
    excerpt: "Pesantren meresmikan gedung asrama baru putri dengan kapasitas 200 santri dan fasilitas modern.",
    date: "10 Feb 2026",
    category: "Pengumuman",
    image: galleryDormitory,
    readTime: "3 menit",
    content: `Pesantren Al-Hikmah meresmikan gedung asrama baru putri yang dibangun dengan investasi sebesar Rp 8 miliar. Gedung empat lantai ini mampu menampung hingga 200 santri putri.

Fasilitas yang tersedia meliputi kamar tidur ber-AC dengan kapasitas 4 orang per kamar, kamar mandi dalam, ruang belajar bersama, kantin, dan area olahraga indoor.

"Dengan gedung asrama baru ini, kami berharap dapat menerima lebih banyak santri putri dan memberikan kenyamanan yang lebih baik," kata Pengasuh Pesantren.

Pembangunan gedung ini merupakan bagian dari masterplan pengembangan pesantren dalam lima tahun ke depan.`,
  },
  {
    id: "bakti-sosial-2026",
    title: "Santri Gelar Bakti Sosial di Desa Tertinggal",
    excerpt: "Ratusan santri mengikuti program bakti sosial dan mengajar di desa-desa tertinggal sekitar pesantren.",
    date: "5 Feb 2026",
    category: "Kegiatan",
    image: heroPesantren,
    readTime: "3 menit",
    content: `Sebagai bentuk kepedulian sosial, Pesantren Al-Hikmah menggelar program bakti sosial yang diikuti oleh 150 santri kelas 11 dan 12.

Kegiatan yang berlangsung selama satu minggu ini meliputi mengajar di sekolah dasar, memberikan les gratis untuk anak-anak, membersihkan lingkungan, dan membagikan sembako kepada warga kurang mampu.

"Program ini bertujuan untuk melatih santri agar memiliki kepekaan sosial dan rasa tanggung jawab terhadap masyarakat sekitar," jelas koordinator kegiatan.

Selain bakti sosial, santri juga mengadakan pengajian akbar yang dihadiri oleh warga dari tiga desa di sekitar lokasi kegiatan.`,
  },
  {
    id: "wisuda-tahfidz-2026",
    title: "Wisuda 50 Hafidz dan Hafidzah Baru",
    excerpt: "Pesantren menggelar wisuda tahfidz untuk 50 santri yang berhasil menyelesaikan hafalan 30 juz Al-Qur'an.",
    date: "1 Feb 2026",
    category: "Prestasi",
    image: galleryQuran,
    readTime: "3 menit",
    content: `Pesantren Al-Hikmah menggelar acara wisuda tahfidz untuk 50 santri yang berhasil menyelesaikan hafalan Al-Qur'an 30 juz dengan predikat mumtaz.

Acara yang dihadiri oleh para wali santri dan tokoh masyarakat ini menjadi momen yang sangat emosional bagi para hafidz dan hafidzah beserta keluarganya.

"Menghafal Al-Qur'an 30 juz bukanlah pencapaian yang mudah. Para santri ini telah menunjukkan kesungguhan dan istiqomah yang luar biasa," ujar Pengasuh Pesantren dalam sambutannya.

Para wisudawan juga mendapatkan beasiswa penuh untuk melanjutkan pendidikan di perguruan tinggi Islam terkemuka.`,
  },
];

const publicGallerySeed = [
  { src: galleryQuran, title: "Halaqah Tahfidz", category: "Akademik", description: "Para santri menjalani program tahfidz Al-Qur'an dengan bimbingan ustadz berpengalaman. Program ini menggunakan metode mutqin yang telah terbukti efektif untuk membantu santri menghafal 30 juz." },
  { src: galleryMosque, title: "Masjid Pesantren", category: "Fasilitas", description: "Masjid utama pesantren yang menjadi pusat kegiatan ibadah dan pengajian. Dilengkapi dengan sound system modern dan dapat menampung hingga 2.000 jamaah." },
  { src: galleryClassroom, title: "Kegiatan Belajar Mengajar", category: "Akademik", description: "Proses pembelajaran di kelas dengan kurikulum terintegrasi antara kurikulum nasional dan kurikulum pesantren. Ruang kelas dilengkapi dengan proyektor dan AC." },
  { src: galleryDormitory, title: "Asrama Santri", category: "Fasilitas", description: "Asrama modern yang nyaman dengan fasilitas lengkap. Setiap kamar dilengkapi dengan tempat tidur bertingkat, lemari pribadi, dan area belajar bersama." },
  { src: gallerySports, title: "Olahraga & Ekstrakurikuler", category: "Kegiatan", description: "Kegiatan olahraga dan ekstrakurikuler untuk menjaga keseimbangan jasmani dan rohani santri. Tersedia lapangan futsal, basket, badminton, dan area panahan." },
  { src: heroPesantren, title: "Kampus Pesantren", category: "Fasilitas", description: "Panorama kampus Pesantren Al-Hikmah yang asri dan hijau. Berlokasi strategis di Bekasi dengan luas area mencapai 5 hektar." },
  { src: galleryClassroom, title: "Laboratorium Komputer", category: "Fasilitas", description: "Lab komputer modern untuk mendukung program keterampilan digital santri. Dilengkapi dengan 40 unit komputer terbaru dan koneksi internet berkecepatan tinggi." },
  { src: galleryQuran, title: "Wisuda Tahfidz", category: "Kegiatan", description: "Acara wisuda tahfidz tahunan sebagai bentuk apresiasi terhadap santri yang telah berhasil menyelesaikan hafalan Al-Qur'an 30 juz." },
  { src: gallerySports, title: "Perlombaan Antar-Asrama", category: "Kegiatan", description: "Kompetisi olahraga dan seni antar-asrama yang diadakan setiap semester untuk mempererat ukhuwah dan sportivitas santri." },
  { src: galleryMosque, title: "Shalat Berjamaah", category: "Kegiatan", description: "Kegiatan shalat berjamaah lima waktu yang wajib diikuti seluruh santri sebagai bagian dari pembentukan karakter Islami." },
  { src: galleryDormitory, title: "Ruang Belajar Asrama", category: "Fasilitas", description: "Area belajar bersama di setiap lantai asrama yang nyaman untuk aktivitas belajar mandiri dan kelompok." },
  { src: heroPesantren, title: "Taman Pesantren", category: "Fasilitas", description: "Area taman hijau yang asri untuk santri beristirahat dan berdiskusi di waktu luang." },
];


// Demo santri (akun wali/santri demo): rapor tiga semester & tabungan, so the portals have real records to show.
const DEMO_NIS = "2024031";
const DEMO_NAME = "Muhammad Azzam Ridwan";
const demoSemesters: Record<string, { subjects: { name: string; score: number; grade: string; teacher: string; tugas: number; uts: number; uas: number; praktik: number }[]; rank: number; totalClass: number; hafalan: number }> = {
  "Ganjil 2024/2025": {
    subjects: [
      { name: "Matematika", score: 82, grade: "A-", teacher: "Ust. Budi", tugas: 80, uts: 78, uas: 85, praktik: 84 },
      { name: "Bahasa Indonesia", score: 80, grade: "A-", teacher: "Ust. Siti", tugas: 78, uts: 82, uas: 80, praktik: 79 },
      { name: "Bahasa Inggris", score: 85, grade: "A", teacher: "Miss Sarah", tugas: 84, uts: 86, uas: 85, praktik: 85 },
      { name: "Bahasa Arab", score: 88, grade: "A", teacher: "Ust. Hamid", tugas: 86, uts: 90, uas: 88, praktik: 87 },
      { name: "Fiqih", score: 84, grade: "A-", teacher: "Ust. Yusuf", tugas: 82, uts: 85, uas: 84, praktik: 83 },
      { name: "Fisika", score: 75, grade: "B+", teacher: "Ust. Rudi", tugas: 74, uts: 76, uas: 75, praktik: 74 },
      { name: "Kimia", score: 76, grade: "B+", teacher: "Ust. Dewi", tugas: 75, uts: 78, uas: 76, praktik: 74 },
      { name: "Biologi", score: 79, grade: "B+", teacher: "Ust. Rina", tugas: 78, uts: 80, uas: 79, praktik: 78 },
      { name: "Tafsir Al-Qur'an", score: 90, grade: "A+", teacher: "Ust. Ahmad", tugas: 88, uts: 92, uas: 90, praktik: 89 },
      { name: "Hadits", score: 87, grade: "A", teacher: "Ust. Khaled", tugas: 85, uts: 88, uas: 87, praktik: 86 },
    ],
    rank: 5, totalClass: 32, hafalan: 12,
  },
  "Genap 2024/2025": {
    subjects: [
      { name: "Matematika", score: 85, grade: "A", teacher: "Ust. Budi", tugas: 83, uts: 84, uas: 87, praktik: 86 },
      { name: "Bahasa Indonesia", score: 83, grade: "A-", teacher: "Ust. Siti", tugas: 82, uts: 84, uas: 83, praktik: 82 },
      { name: "Bahasa Inggris", score: 87, grade: "A", teacher: "Miss Sarah", tugas: 86, uts: 88, uas: 87, praktik: 86 },
      { name: "Bahasa Arab", score: 90, grade: "A+", teacher: "Ust. Hamid", tugas: 88, uts: 91, uas: 90, praktik: 89 },
      { name: "Fiqih", score: 86, grade: "A", teacher: "Ust. Yusuf", tugas: 84, uts: 87, uas: 86, praktik: 85 },
      { name: "Fisika", score: 77, grade: "B+", teacher: "Ust. Rudi", tugas: 75, uts: 78, uas: 77, praktik: 76 },
      { name: "Kimia", score: 78, grade: "B+", teacher: "Ust. Dewi", tugas: 77, uts: 79, uas: 78, praktik: 76 },
      { name: "Biologi", score: 81, grade: "A-", teacher: "Ust. Rina", tugas: 80, uts: 82, uas: 81, praktik: 80 },
      { name: "Tafsir Al-Qur'an", score: 93, grade: "A+", teacher: "Ust. Ahmad", tugas: 91, uts: 94, uas: 93, praktik: 92 },
      { name: "Hadits", score: 89, grade: "A", teacher: "Ust. Khaled", tugas: 87, uts: 90, uas: 89, praktik: 88 },
    ],
    rank: 4, totalClass: 32, hafalan: 13,
  },
  "Ganjil 2025/2026": {
    subjects: [
      { name: "Matematika", score: 88, grade: "A", teacher: "Ust. Budi", tugas: 86, uts: 87, uas: 90, praktik: 89 },
      { name: "Bahasa Indonesia", score: 85, grade: "A", teacher: "Ust. Siti", tugas: 84, uts: 86, uas: 85, praktik: 84 },
      { name: "Bahasa Inggris", score: 90, grade: "A+", teacher: "Miss Sarah", tugas: 89, uts: 91, uas: 90, praktik: 89 },
      { name: "Bahasa Arab", score: 92, grade: "A+", teacher: "Ust. Hamid", tugas: 90, uts: 93, uas: 92, praktik: 91 },
      { name: "Fiqih", score: 88, grade: "A", teacher: "Ust. Yusuf", tugas: 86, uts: 89, uas: 88, praktik: 87 },
      { name: "Fisika", score: 78, grade: "B+", teacher: "Ust. Rudi", tugas: 76, uts: 79, uas: 78, praktik: 77 },
      { name: "Kimia", score: 80, grade: "A-", teacher: "Ust. Dewi", tugas: 79, uts: 81, uas: 80, praktik: 78 },
      { name: "Biologi", score: 83, grade: "A-", teacher: "Ust. Rina", tugas: 82, uts: 84, uas: 83, praktik: 82 },
      { name: "Tafsir Al-Qur'an", score: 95, grade: "A+", teacher: "Ust. Ahmad", tugas: 93, uts: 96, uas: 95, praktik: 94 },
      { name: "Hadits", score: 91, grade: "A+", teacher: "Ust. Khaled", tugas: 89, uts: 92, uas: 91, praktik: 90 },
    ],
    rank: 3, totalClass: 32, hafalan: 15,
  },
};

const gradeLetter = (n: number) => (n >= 90 ? "A+" : n >= 85 ? "A" : n >= 80 ? "A-" : n >= 75 ? "B+" : n >= 70 ? "B" : n >= 65 ? "B-" : "C");
const demoGrades: GradeEntry[] = Object.entries(demoSemesters).flatMap(([semester, info], si) =>
  info.subjects.flatMap((sub, ji) =>
    (["Tugas", "UTS", "UAS", "Praktik"] as const).map((type, ti) => {
      const score = { Tugas: sub.tugas, UTS: sub.uts, UAS: sub.uas, Praktik: sub.praktik }[type];
      return {
        id: `GD-${si}-${ji}-${ti}`,
        studentId: DEMO_NIS,
        student: DEMO_NAME,
        nis: DEMO_NIS,
        class: "X-A",
        dormitory: "Asrama 1",
        subject: sub.name,
        teacher: sub.teacher,
        semester,
        type,
        score,
        grade: gradeLetter(score),
      };
    }),
  ),
);

const demoSavings: SavingsStudent = {
  id: "S-DEMO",
  name: DEMO_NAME,
  nis: DEMO_NIS,
  class: "X-A",
  branch: "Pusat",
  balance: 0,
  transactions: [
    { id: "TD8", date: "2026-03-05", description: "Setoran dari wali", type: "deposit", amount: 200000, operator: "Admin Pusat" },
    { id: "TD7", date: "2026-02-20", description: "Setoran dari wali", type: "deposit", amount: 300000, operator: "Admin Pusat" },
    { id: "TD6", date: "2026-02-15", description: "Penarikan jajan mingguan", type: "withdraw", amount: 100000, operator: "Ustadz Hamid" },
    { id: "TD5", date: "2026-02-10", description: "Setoran dari wali", type: "deposit", amount: 200000, operator: "Admin Pusat" },
    { id: "TD4", date: "2026-02-01", description: "Penarikan jajan mingguan", type: "withdraw", amount: 100000, operator: "Ustadz Hamid" },
    { id: "TD3", date: "2026-01-25", description: "Setoran dari wali", type: "deposit", amount: 400000, operator: "Admin Pusat" },
    { id: "TD2", date: "2026-01-15", description: "Penarikan jajan mingguan", type: "withdraw", amount: 100000, operator: "Ustadz Hamid" },
    { id: "TD1", date: "2026-01-05", description: "Setoran awal", type: "deposit", amount: 400000, operator: "Admin Pusat" },
  ],
};
demoSavings.balance = computeBalance(demoSavings.transactions);

// ─── Stores ───

/** Program ids a class / subject / room is meant for; empty or missing = every program. */
type ProgramScoped = { programs?: string[] };

export type ClassRow = (typeof classSeed)[number] & ProgramScoped;
export type SubjectRow = (typeof subjectSeed)[number] & ProgramScoped;
export type ExpenseRow = (typeof expenseSeed)[number];
export type InventoryRow = (typeof inventorySeed)[number];
export type GuardianRow = (typeof guardianSeed)[number] & { branch: string };
export type RoomRow = (typeof mockRooms)[number] & ProgramScoped;
export interface BranchRow { id: string; key: string; name: string; location: string; status: string }
export interface UserAccountRow {
  id: string;
  name: string;
  email: string;
  username: string;
  role: UserRole;
  branch: string;
  studentNis: string;
  status: string;
  lastLogin: string;
  /** Only sent when setting a new password; the server never returns it. */
  password: string;
}

export const branchStore = createStore<BranchRow[]>("branches", mockBranches.map((b) => ({ ...b })));
export const userAccountStore = createStore<UserAccountRow[]>("users", []);
export const classStore = createStore<ClassRow[]>("classes", classSeed);
export const subjectStore = createStore<SubjectRow[]>("subjects", subjectSeed);
export const roomStore = createStore<RoomRow[]>("rooms", mockRooms);
export const inventoryStore = createStore<InventoryRow[]>("inventory", inventorySeed);
export const guardianStore = createStore<GuardianRow[]>(
  "guardians",
  guardianSeed.map((g) => ({ ...g, branch: branchOfName(g.children.split(",")[0]) })),
);
export const gradeStore = createStore<GradeEntry[]>(
  "grades",
  [...gradeSeed.map((g) => ({ ...g, nis: nisOfName(g.student) })), ...demoGrades],
  // Older rows name semesters "Ganjil 2024"; show them as "Ganjil 2024/2025" like the rest.
  { normalize: (rows) => rows.map((g) => ({ ...g, semester: normalizeSemester(g.semester) })) },
);
export const expenseStore = createStore<ExpenseRow[]>("expenses", expenseSeed);
/** A row of the Payments ledger. Rows written by the payment server (server/payments) also carry the fee and total. */
export type PaymentLedgerRow = (typeof paymentSeed)[number] & {
  nis?: string;
  fee?: string;
  amount?: string;
  purpose?: string;
  referenceId?: string;
  gatewayStatus?: string;
};
export const paymentStore = createStore<PaymentLedgerRow[]>("payments", paymentSeed.map((p) => ({ ...p, nis: nisOfName(p.student) })));
export const savingsStore = createStore<SavingsStudent[]>(
  "savings",
  // The demo savings list used its own NIS format; link each account to the real santri.
  [...savingsSeed.map((s) => ({ ...s, nis: nisOfName(s.name) || s.nis, branch: branchOfName(s.name) })), demoSavings],
);

export const newsStore = createStore<NewsItem[]>(
  "news",
  publicNewsSeed.map((n) => ({
    id: n.id,
    title: n.title,
    category: n.category,
    excerpt: n.excerpt,
    imageUrl: assetRef(n.image),
    content: n.content,
    date: isoDate(n.date),
    author: "Admin",
    readTime: n.readTime,
    status: "Terbit",
  })),
);
export const galleryStore = createStore<GalleryItem[]>(
  "gallery",
  publicGallerySeed.map((g, i) => ({
    id: `G${String(i + 1).padStart(3, "0")}`,
    title: g.title,
    category: g.category,
    description: g.description,
    imageUrl: assetRef(g.src),
    status: "Aktif",
    createdAt: "2026-03-01",
  })),
);
export const contactInfoStore = createStore<ContactInfo[]>("contact_info", contactInfoSeed);
export const contactMessageStore = createStore<ContactMessage[]>("contact_messages", contactMessageSeed);
export const registrationStore = createStore<RegistrationItem[]>("registrations", registrationSeed);

// ─── Helpers for pages ───

export const resolveContentImage = resolveHeroImage;

/** "2026-03-05" → "5 Mar 2026" for the public site. */
export function formatNewsDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

/** Published news in the shape the public pages render. */
export interface PublicNews {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  category: string;
  image: string;
  readTime: string;
  content: string;
}
export function usePublishedNews(): PublicNews[] {
  const items = useStore(newsStore);
  return useMemo(
    () =>
      items
        .filter((n) => n.status === "Terbit")
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((n) => ({ id: n.id, title: n.title, excerpt: n.excerpt, date: formatNewsDate(n.date), category: n.category, image: resolveHeroImage(n.imageUrl), readTime: n.readTime, content: n.content })),
    [items],
  );
}

export function usePublicGallery() {
  const items = useStore(galleryStore);
  return useMemo(
    () => items.filter((g) => g.status === "Aktif").map((g) => ({ id: g.id, src: resolveHeroImage(g.imageUrl), title: g.title, category: g.category, description: g.description })),
    [items],
  );
}

/** Branch choices for selects/filters, kept in sync with the Branches page. */
export function useBranchOptions() {
  const branches = useStore(branchStore);
  return useMemo(() => branches.map((b) => ({ value: b.key, label: b.key })), [branches]);
}
