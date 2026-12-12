// ─── Shared Programs Data ───
// This file is the single source of truth for programs displayed on both
// the public frontend (Index.tsx) and the admin management page (ManagePrograms.tsx).
// When connecting to a backend, replace this with API calls.

import { createStore } from "@/lib/store";
import { resolveHeroImage } from "@/data/heroData";

export interface ProgramItem {
  id: string;
  title: string;
  category: string;
  description: string;
  iconKey: string;
  badge: string;
  status: string;
  order: number;
  highlights: string[];
  createdAt: string;
  /** `asset:<key>` for bundled photos, or an uploaded image (data URL). */
  image: string;
  /** Who the program is for, e.g. "MTs & MA". */
  level: string;
  duration: string;
  schedule: string;
  /** Longer explanation shown in the detail modal. */
  overview: string;
  /** What santri achieve by the end of the program. */
  outcomes: string[];
  /**
   * Admissions (PSB): "open" follows the program's wave dates, "closed" pauses registration
   * whatever the dates say, "none" means the program is not offered through PSB (e.g. an ekstrakurikuler).
   */
  admission: AdmissionMode;
  /** Monthly tuition (SPP) for santri in this program, e.g. "Rp 1.500.000". Empty = the general SPP applies. */
  tuition: string;
  /** Seats per intake; empty = no limit published. */
  quota: string;
}

export type AdmissionMode = "open" | "closed" | "none";

export const admissionModeLabels: Record<AdmissionMode, string> = {
  open: "Dibuka (ikuti jadwal)",
  closed: "Ditutup sementara",
  none: "Tidak menerima pendaftaran",
};

export const programCategories = ["Semua", "Keagamaan", "Akademik", "Bahasa", "Keterampilan"];

/** Seed rows (summary fields); detail fields are merged in below. */
export const programsData: Omit<ProgramItem, "image" | "level" | "duration" | "schedule" | "overview" | "outcomes" | "admission" | "tuition" | "quota">[] = [
  { id: "P001", title: "Tahfidz Al-Qur'an", category: "Keagamaan", description: "Program intensif hafalan Al-Qur'an 30 juz dengan metode modern dan bimbingan ustadz berpengalaman.", iconKey: "BookOpen", badge: "Unggulan", status: "Aktif", order: 1, highlights: ["Hafalan 30 juz", "Metode Mutqin", "Sanad bersambung"], createdAt: "2026-01-10" },
  { id: "P002", title: "Kurikulum Nasional + Diniyah", category: "Akademik", description: "Perpaduan kurikulum Kementerian Pendidikan dan kurikulum pesantren untuk keseimbangan ilmu.", iconKey: "GraduationCap", badge: "", status: "Aktif", order: 2, highlights: ["Ijazah formal", "Kurikulum diniyah", "UN & UAMBN"], createdAt: "2026-01-10" },
  { id: "P003", title: "Bahasa Arab & Inggris", category: "Bahasa", description: "Program bilingual aktif dengan native speaker dan sertifikasi TOEFL & TOAFL.", iconKey: "Globe", badge: "", status: "Aktif", order: 3, highlights: ["Native speaker", "TOEFL prep", "Daily conversation"], createdAt: "2026-01-12" },
  { id: "P004", title: "Pendidikan Karakter", category: "Keagamaan", description: "Pembentukan akhlak mulia melalui pembiasaan ibadah, kedisiplinan, dan kemandirian.", iconKey: "Heart", badge: "", status: "Aktif", order: 4, highlights: ["Pembiasaan ibadah", "Leadership", "Kemandirian"], createdAt: "2026-01-15" },
  { id: "P005", title: "Olimpiade & Kompetisi", category: "Akademik", description: "Pembinaan santri berprestasi untuk kompetisi sains, bahasa, dan keagamaan tingkat nasional.", iconKey: "Award", badge: "", status: "Aktif", order: 5, highlights: ["OSN", "KSM", "Kompetisi bahasa"], createdAt: "2026-01-18" },
  { id: "P006", title: "Keterampilan Digital", category: "Akademik", description: "Pembekalan teknologi informasi, coding, dan desain grafis untuk menghadapi era digital.", iconKey: "BarChart3", badge: "", status: "Aktif", order: 6, highlights: ["Coding", "Desain grafis", "Digital literacy"], createdAt: "2026-01-20" },
  { id: "P007", title: "Kajian Kitab Kuning", category: "Keagamaan", description: "Pengkajian kitab-kitab klasik karya ulama terdahulu dengan metode sorogan dan bandongan.", iconKey: "BookOpen", badge: "Unggulan", status: "Aktif", order: 7, highlights: ["Metode sorogan", "Bandongan", "Kitab klasik"], createdAt: "2026-02-01" },
  { id: "P008", title: "Public Speaking", category: "Keterampilan", description: "Pelatihan pidato 3 bahasa (Indonesia, Arab, Inggris) untuk membangun kepercayaan diri santri.", iconKey: "Users", badge: "", status: "Aktif", order: 8, highlights: ["Pidato 3 bahasa", "Debat", "MC training"], createdAt: "2026-02-05" },
  { id: "P009", title: "Seni Kaligrafi", category: "Keterampilan", description: "Pelatihan seni kaligrafi Arab dengan berbagai gaya tulis seperti Naskhi, Tsuluts, dan Diwani.", iconKey: "Star", badge: "", status: "Nonaktif", order: 9, highlights: ["Naskhi", "Tsuluts", "Diwani"], createdAt: "2026-02-10" },
  { id: "P010", title: "Entrepreneurship Santri", category: "Keterampilan", description: "Program kewirausahaan yang melatih santri mengelola usaha koperasi dan UMKM pesantren.", iconKey: "Rocket", badge: "", status: "Aktif", order: 10, highlights: ["Bisnis plan", "Koperasi", "UMKM pesantren"], createdAt: "2026-02-15" },
  { id: "P011", title: "Tahsin & Tajwid", category: "Keagamaan", description: "Perbaikan bacaan Al-Qur'an dengan kaidah tajwid yang benar bersama pengajar bersertifikat.", iconKey: "BookOpen", badge: "", status: "Aktif", order: 11, highlights: ["Tajwid", "Makhraj", "Sertifikasi"], createdAt: "2026-02-20" },
  { id: "P012", title: "Robotika & Sains", category: "Akademik", description: "Klub robotika dan eksperimen sains untuk menumbuhkan minat STEM di kalangan santri.", iconKey: "Lightbulb", badge: "Baru", status: "Aktif", order: 12, highlights: ["Robotika", "Lab sains", "IoT project"], createdAt: "2026-03-01" },
];

// ─── Detail content shown in the homepage program modal ───
type ProgramDetail = Pick<ProgramItem, "image" | "level" | "duration" | "schedule" | "overview" | "outcomes">;
type ProgramAdmissionSeed = Pick<ProgramItem, "admission" | "tuition" | "quota">;

/** The three PSB tracks; every other program is a co-curricular offered to enrolled santri. */
const admissionSeed: Record<string, ProgramAdmissionSeed> = {
  P001: { admission: "open", tuition: "Rp 1.750.000", quota: "60" },
  P002: { admission: "open", tuition: "Rp 1.500.000", quota: "120" },
  P003: { admission: "open", tuition: "Rp 1.600.000", quota: "60" },
};

const programDetails: Record<string, ProgramDetail> = {
  P001: { image: "asset:gallery-quran", level: "MTs & MA", duration: "3–6 tahun", schedule: "Ba'da Subuh & ba'da Maghrib", overview: "Santri menyetor hafalan baru setiap pagi dan mengulang (muraja'ah) setiap sore dalam halaqah kecil 10–12 santri. Setiap juz diuji oleh musyrif sebelum santri melanjutkan, dan capaian dilaporkan kepada wali melalui portal.", outcomes: ["Hafalan mutqin sesuai target jenjang", "Tajwid & makhraj teruji", "Ijazah tahfidz bersanad"] },
  P002: { image: "asset:gallery-classroom", level: "MTs & MA", duration: "3 tahun per jenjang", schedule: "Senin–Sabtu, 07.00–14.00", overview: "Pelajaran umum mengikuti kurikulum nasional, lalu sore hari diisi pelajaran diniyah: fiqih, aqidah, hadits, nahwu, dan sharaf. Santri lulus dengan ijazah formal sekaligus syahadah diniyah.", outcomes: ["Ijazah formal MTs/MA", "Syahadah diniyah", "Siap melanjutkan ke PTN maupun Timur Tengah"] },
  P003: { image: "asset:gallery-classroom", level: "Semua jenjang", duration: "Sepanjang masa studi", schedule: "Harian, pekan Arab & pekan Inggris bergantian", overview: "Lingkungan berbahasa: santri wajib bercakap dalam bahasa Arab atau Inggris di asrama sesuai pekan yang berlaku. Kosakata baru diberikan setiap pagi dan diuji lewat muhadatsah, pidato, dan tes berkala.", outcomes: ["Percakapan aktif Arab & Inggris", "Persiapan TOEFL & TOAFL", "Pidato dua bahasa"] },
  P004: { image: "asset:gallery-mosque", level: "Semua jenjang", duration: "Sepanjang masa studi", schedule: "Terintegrasi dalam keseharian asrama", overview: "Karakter dibentuk lewat pembiasaan: shalat berjamaah, piket asrama, organisasi santri, dan pendampingan musyrif 24 jam. Setiap santri memiliki catatan adab dan kedisiplinan yang dipantau bersama wali.", outcomes: ["Disiplin ibadah harian", "Kemandirian & tanggung jawab", "Pengalaman memimpin organisasi"] },
  P005: { image: "asset:gallery-classroom", level: "MTs & MA (seleksi)", duration: "Per musim kompetisi", schedule: "Kelas khusus 3× sepekan", overview: "Santri berbakat dipilih melalui tes internal dan dibina oleh pembimbing khusus untuk OSN, KSM, dan lomba bahasa. Latihan soal, simulasi, dan karantina dilakukan menjelang kompetisi.", outcomes: ["Pembinaan OSN & KSM", "Simulasi soal berkala", "Pendampingan hingga tingkat nasional"] },
  P006: { image: "asset:gallery-classroom", level: "MA", duration: "2 semester per level", schedule: "Sore hari, 2× sepekan", overview: "Santri belajar dasar pemrograman web, desain grafis, dan literasi digital yang aman. Setiap semester ditutup dengan proyek nyata, misalnya situs atau materi dakwah digital.", outcomes: ["Dasar HTML, CSS & JavaScript", "Desain grafis untuk dakwah", "Portofolio proyek digital"] },
  P007: { image: "asset:gallery-mosque", level: "MTs & MA", duration: "Bertahap per kitab", schedule: "Ba'da Ashar & ba'da Isya", overview: "Kitab klasik dikaji dengan metode sorogan (santri membaca di hadapan ustadz) dan bandongan (ustadz membaca, santri memaknai). Kitab disusun bertingkat dari dasar hingga lanjutan.", outcomes: ["Membaca kitab gundul", "Pemahaman fiqih & akhlak klasik", "Sanad keilmuan dari guru"] },
  P008: { image: "asset:hero-pesantren", level: "Semua jenjang", duration: "Sepanjang masa studi", schedule: "Muhadharah setiap Kamis malam", overview: "Setiap santri mendapat giliran berpidato dalam bahasa Indonesia, Arab, dan Inggris di muhadharah pekanan. Kelas lanjutan melatih debat, MC, dan presentasi.", outcomes: ["Pidato tiga bahasa", "Debat & presentasi", "Percaya diri tampil di depan umum"] },
  P009: { image: "asset:gallery-quran", level: "Semua jenjang", duration: "2 semester", schedule: "Ekstrakurikuler pekanan", overview: "Pelatihan kaligrafi Arab dari dasar hingga karya pameran, dengan gaya Naskhi, Tsuluts, dan Diwani.", outcomes: ["Menguasai tiga gaya khat", "Karya untuk pameran", "Persiapan lomba kaligrafi"] },
  P010: { image: "asset:hero-pesantren", level: "MA", duration: "2 semester", schedule: "Sore hari, 2× sepekan", overview: "Santri mengelola koperasi dan unit usaha pesantren secara bergiliran — dari menyusun rencana usaha, mencatat keuangan, hingga melayani pembeli.", outcomes: ["Menyusun rencana usaha", "Pencatatan keuangan sederhana", "Pengalaman mengelola koperasi"] },
  P011: { image: "asset:gallery-quran", level: "Semua jenjang", duration: "1–2 semester", schedule: "Ba'da Subuh", overview: "Perbaikan bacaan dari makhraj hingga hukum tajwid bersama pengajar bersertifikat, dengan kelompok kecil sesuai hasil tes awal.", outcomes: ["Makhraj & sifat huruf benar", "Hukum tajwid lengkap", "Sertifikat tahsin"] },
  P012: { image: "asset:gallery-classroom", level: "MTs & MA", duration: "2 semester", schedule: "Klub sore, 2× sepekan", overview: "Klub robotika dan eksperimen sains: merakit robot sederhana, pemrograman mikrokontroler, dan proyek IoT untuk kebutuhan pesantren.", outcomes: ["Merakit & memprogram robot", "Eksperimen sains terbimbing", "Proyek IoT tim"] },
};

const DEFAULT_DETAIL: ProgramDetail = { image: "asset:hero-pesantren", level: "", duration: "", schedule: "", overview: "", outcomes: [] };
const ADMISSION_MODES: AdmissionMode[] = ["open", "closed", "none"];

const toList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String) : typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];

/** Fill in fields older saved rows may lack, and accept comma-separated text for list fields. */
export function normalizeProgram(p: ProgramItem): ProgramItem {
  return {
    ...DEFAULT_DETAIL,
    ...p,
    image: p.image || DEFAULT_DETAIL.image,
    highlights: toList(p.highlights),
    outcomes: toList(p.outcomes),
    order: Number(p.order) || 0,
    // Rows saved before admissions were linked to programs get the seeded PSB setting.
    admission: ADMISSION_MODES.includes(p.admission) ? p.admission : admissionSeed[p.id]?.admission ?? "none",
    tuition: p.tuition ?? admissionSeed[p.id]?.tuition ?? "",
    quota: p.quota ?? admissionSeed[p.id]?.quota ?? "",
  };
}

/** Programs shown on the homepage; edited from Admin › Program. */
export const programStore = createStore<ProgramItem[]>(
  "programs",
  programsData.map((p) => normalizeProgram({ ...DEFAULT_DETAIL, ...p, ...programDetails[p.id] } as ProgramItem)),
  { normalize: (rows) => rows.map(normalizeProgram) },
);

/** Resolve a program photo (`asset:<key>` or uploaded data URL). */
export const resolveProgramImage = resolveHeroImage;

/** Program titles by id, for showing per-program settings stored as ids. */
export function programTitle(programs: ProgramItem[], id: string) {
  return programs.find((p) => p.id === id)?.title ?? id;
}

/** "Semua program" or the selected program names, for tables. */
export function programScopeLabel(ids: unknown, titleOf: (id: string) => string) {
  const list = Array.isArray(ids) ? ids.map(String) : [];
  return list.length ? list.map(titleOf).join(", ") : "Semua program";
}
