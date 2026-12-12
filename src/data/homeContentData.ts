import { createStore } from "@/lib/store";
import { resolveHeroImage } from "@/data/heroData";
import { today } from "@/lib/dates";

// ─── Homepage "Tentang Kami" & "Fasilitas" content, edited from Admin › Tentang & Fasilitas ───
// Images are stored as `asset:<key>` (bundled photos) or uploaded data URLs, like the hero slides.

export interface AboutContent {
  title: string;
  /** Part of the title shown in green; must appear inside `title` to be highlighted. */
  highlight: string;
  intro: string;
  foundedYear: number;
  vision: string;
  missions: string[];
  mainImage: string;
  mainImageAlt: string;
  insetImage: string;
  insetImageAlt: string;
  buttonLabel: string;
}

export interface FacilitiesContent {
  title: string;
  description: string;
  mainImage: string;
  mainCaption: string;
  secondaryImage: string;
  secondaryCaption: string;
  roundImage: string;
  statValue: string;
  statUnit: string;
  statLabel: string;
}

export interface FacilityItem {
  id: string;
  title: string;
  desc: string;
  iconKey: string;
  order: number;
  status: "Aktif" | "Nonaktif";
  createdAt: string;
}

export const defaultAbout: AboutContent = {
  title: "Membangun peradaban dari pondok pesantren.",
  highlight: "pondok pesantren",
  intro:
    "Didirikan pada tahun 1985, Pesantren Al-Hikmah telah mencetak ribuan alumni yang berkontribusi di berbagai bidang. Kami menjaga keseimbangan antara ilmu agama dan ilmu pengetahuan umum — modern dalam cara, tetap setia pada tradisi pesantren.",
  foundedYear: 1985,
  vision: "Pesantren modern terdepan yang mencetak generasi berilmu, beramal, dan berakhlak mulia.",
  missions: [
    "Memadukan kurikulum nasional, diniyah, dan tahfidz dalam satu jadwal harian yang seimbang.",
    "Membiasakan adab, ibadah, dan kemandirian melalui kehidupan asrama 24 jam.",
    "Membekali santri dengan bahasa, sains, dan keterampilan hidup untuk berkhidmah di masyarakat.",
  ],
  mainImage: "asset:gallery-mosque",
  mainImageAlt: "Interior masjid Pesantren Al-Hikmah",
  insetImage: "asset:gallery-quran",
  insetImageAlt: "Halaqah tahfidz santri",
  buttonLabel: "Lihat program kami",
};

export const defaultFacilities: FacilitiesContent = {
  title: "Lingkungan belajar yang nyaman & modern",
  description: "Fasilitas yang menunjang proses belajar mengajar sekaligus kehidupan santri di asrama, dirawat setiap hari.",
  mainImage: "asset:gallery-dormitory",
  mainCaption: "Asrama",
  secondaryImage: "asset:gallery-sports",
  secondaryCaption: "Lapangan",
  roundImage: "asset:gallery-classroom",
  statValue: "24",
  statUnit: "jam",
  statLabel: "pendampingan musyrif di setiap asrama",
};

export const defaultFacilityItems: FacilityItem[] = [
  { id: "F001", title: "Asrama Modern", desc: "Kamar nyaman ber-AC dengan fasilitas lengkap", iconKey: "BedDouble", order: 1, status: "Aktif", createdAt: "2026-01-01" },
  { id: "F002", title: "Perpustakaan Digital", desc: "Ribuan koleksi buku fisik & e-book", iconKey: "Library", order: 2, status: "Aktif", createdAt: "2026-01-01" },
  { id: "F003", title: "Lapangan Olahraga", desc: "Futsal, basket, badminton, dan panahan", iconKey: "Dumbbell", order: 3, status: "Aktif", createdAt: "2026-01-01" },
  { id: "F004", title: "Dapur & Kantin", desc: "Menu bergizi dengan standar kesehatan", iconKey: "Utensils", order: 4, status: "Aktif", createdAt: "2026-01-01" },
];

export const aboutStore = createStore<AboutContent>("home-about", defaultAbout);
export const facilitiesStore = createStore<FacilitiesContent>("home-facilities", defaultFacilities);
export const facilityItemsStore = createStore<FacilityItem[]>("home-facility-items", defaultFacilityItems);

/** Older saved copies may miss newer fields; fill them from the defaults. */
export const withAboutDefaults = (a: Partial<AboutContent>): AboutContent => ({ ...defaultAbout, ...a, missions: a.missions ?? defaultAbout.missions });
export const withFacilitiesDefaults = (f: Partial<FacilitiesContent>): FacilitiesContent => ({ ...defaultFacilities, ...f });

export const resolveHomeImage = resolveHeroImage;

// ─── Stats bar under the hero ───
export interface HomeStat {
  id: string;
  /** Whole number the counter animates up to, e.g. 1250. */
  value: number;
  /** Shown after the number, e.g. "+". */
  suffix: string;
  label: string;
  iconKey: string;
  order: number;
  status: "Aktif" | "Nonaktif";
  createdAt: string;
}

export const defaultStats: HomeStat[] = [
  { id: "S001", value: 1250, suffix: "+", label: "Santri aktif", iconKey: "GraduationCap", order: 1, status: "Aktif", createdAt: "2026-01-01" },
  { id: "S002", value: 85, suffix: "+", label: "Tenaga pengajar", iconKey: "Users", order: 2, status: "Aktif", createdAt: "2026-01-01" },
  { id: "S003", value: 15000, suffix: "+", label: "Alumni", iconKey: "Award", order: 3, status: "Aktif", createdAt: "2026-01-01" },
  { id: "S004", value: 3, suffix: "", label: "Cabang pesantren", iconKey: "Building2", order: 4, status: "Aktif", createdAt: "2026-01-01" },
];

export const statsStore = createStore<HomeStat[]>("home-stats", defaultStats);

/** Accepts "1.250", "1,250" or 1250 from the admin form. */
export function normalizeStat(s: HomeStat): HomeStat {
  const value = typeof s.value === "number" ? s.value : Number(String(s.value ?? "").replace(/[^\d]/g, ""));
  return {
    ...s,
    value: Number.isFinite(value) ? value : 0,
    suffix: s.suffix ?? "",
    order: Number(s.order) || 0,
    status: s.status || "Aktif",
    iconKey: s.iconKey || "Star",
    createdAt: s.createdAt || today(),
  };
}

// ─── Testimonials ───
export interface Testimonial {
  id: string;
  name: string;
  /** e.g. "Wali Santri", "Alumni & Pengajar". */
  role: string;
  text: string;
  order: number;
  status: "Aktif" | "Nonaktif";
}

export const defaultTestimonials: Testimonial[] = [
  {
    id: "T001",
    name: "H. Ahmad Fauzi, S.Pd.",
    role: "Wali Santri",
    text: "Alhamdulillah, anak saya berkembang pesat di sini. Hafalan Qur'an-nya sudah 15 juz dan nilai akademiknya tetap excellent.",
    order: 1,
    status: "Aktif",
  },
  {
    id: "T002",
    name: "Ustadzah Nur Aisyah, M.A.",
    role: "Alumni & Pengajar",
    text: "Pesantren ini membentuk saya menjadi pribadi yang kuat. Sekarang saya bangga bisa mengabdi kembali sebagai pengajar.",
    order: 2,
    status: "Aktif",
  },
  {
    id: "T003",
    name: "Muhammad Rizki",
    role: "Santri Kelas 12",
    text: "Di sini saya belajar keseimbangan — hafal Qur'an, juara olimpiade sains, dan tetap bisa main futsal setiap sore.",
    order: 3,
    status: "Aktif",
  },
];

export const normalizeTestimonial = (t: Testimonial): Testimonial => ({ ...t, order: Number(t.order) || 0, status: t.status || "Aktif" });
export const testimonialStore = createStore<Testimonial[]>("home-testimonials", defaultTestimonials);

/** Initials for the avatar circle: "H. Ahmad Fauzi, S.Pd." → "AF". */
export function initialsOf(name: string): string {
  const words = name
    .replace(/,.*$/, "")
    .split(/s+/)
    .filter((w) => w && !/^(h|hj|kh|dr|ir|ust|ustadz|ustadzah).?$/i.test(w.replace(/.$/, "")));
  return (words.map((w) => w[0]).join("").slice(0, 2) || "?").toUpperCase();
}
