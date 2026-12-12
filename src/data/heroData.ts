import { createStore } from "@/lib/store";

import heroPesantren from "@/assets/hero-pesantren.jpg";
import galleryMosque from "@/assets/gallery-mosque.jpg";
import galleryQuran from "@/assets/gallery-quran.jpg";
import galleryClassroom from "@/assets/gallery-classroom.jpg";
import galleryDormitory from "@/assets/gallery-dormitory.jpg";
import gallerySports from "@/assets/gallery-sports.jpg";

/** Photos bundled with the site. Stored as `asset:<key>` so saved slides survive rebuilds (hashed URLs change). */
export const HERO_ASSETS: Record<string, { src: string; label: string }> = {
  "hero-pesantren": { src: heroPesantren, label: "Kampus dari udara" },
  "gallery-mosque": { src: galleryMosque, label: "Masjid" },
  "gallery-quran": { src: galleryQuran, label: "Halaqah tahfidz" },
  "gallery-classroom": { src: galleryClassroom, label: "Ruang kelas" },
  "gallery-dormitory": { src: galleryDormitory, label: "Asrama" },
  "gallery-sports": { src: gallerySports, label: "Olahraga" },
};

export interface HeroSlide {
  id: string;
  /** Short caption shown on the photo (e.g. "Masjid pesantren"). */
  caption: string;
  /** Description for screen readers. */
  alt: string;
  /** `asset:<key>` for bundled photos, or an uploaded image (data URL). */
  imageUrl: string;
  order: number;
  status: "Aktif" | "Nonaktif";
  createdAt: string;
}

export const heroSlideStore = createStore<HeroSlide[]>("hero_slides", [
  { id: "H001", caption: "Kampus & asrama", alt: "Kampus dan asrama Pesantren Al-Hikmah dilihat dari udara", imageUrl: "asset:hero-pesantren", order: 1, status: "Aktif", createdAt: "2026-01-01" },
  { id: "H002", caption: "Masjid pesantren", alt: "Interior masjid pesantren", imageUrl: "asset:gallery-mosque", order: 2, status: "Aktif", createdAt: "2026-01-01" },
  { id: "H003", caption: "Halaqah tahfidz", alt: "Santri mengikuti halaqah tahfidz Al-Qur'an", imageUrl: "asset:gallery-quran", order: 3, status: "Aktif", createdAt: "2026-01-05" },
  { id: "H004", caption: "Kelas diniyah & umum", alt: "Kegiatan belajar di kelas", imageUrl: "asset:gallery-classroom", order: 4, status: "Aktif", createdAt: "2026-01-05" },
  { id: "H005", caption: "Asrama santri", alt: "Kamar asrama santri yang rapi", imageUrl: "asset:gallery-dormitory", order: 5, status: "Nonaktif", createdAt: "2026-01-05" },
]);

/** Resolve a stored image reference to a usable URL (also maps legacy `/assets/<file>.jpg` paths). */
export function resolveHeroImage(ref: string): string {
  if (ref.startsWith("asset:")) return HERO_ASSETS[ref.slice(6)]?.src ?? "";
  const legacy = ref.match(/^\/assets\/([\w-]+)\.\w+$/);
  if (legacy && HERO_ASSETS[legacy[1]]) return HERO_ASSETS[legacy[1]].src;
  return ref;
}

/** Active slides in display order, with resolved image URLs. */
export function activeHeroSlides(slides: HeroSlide[]) {
  return slides
    .filter((s) => s.status === "Aktif" && resolveHeroImage(s.imageUrl))
    .sort((a, b) => Number(a.order) - Number(b.order))
    .map((s) => ({ ...s, src: resolveHeroImage(s.imageUrl) }));
}

// ───────────── Rotating quotes (Al-Qur'an, Hadits, Mahfudzat) ─────────────

export type QuoteKind = "Al-Qur'an" | "Hadits" | "Mahfudzat";

export interface HeroQuote {
  id: string;
  kind: QuoteKind;
  arabic: string;
  /** Optional transliteration (useful for short mahfudzat). */
  latin?: string;
  translation: string;
  /** Citation, e.g. "QS. Al-Mujadilah: 11" or "HR. Bukhari no. 5027". */
  source: string;
  order: number;
  status: "Aktif" | "Nonaktif";
}

export interface HeroQuoteSettings {
  enabled: boolean;
  /** Seconds each quote stays on screen. */
  intervalSec: number;
  showArabic: boolean;
}

export const heroQuoteStore = createStore<HeroQuote[]>("hero_quotes", [
  { id: "Q01", kind: "Mahfudzat", arabic: "مَنْ جَدَّ وَجَدَ", latin: "Man jadda wajada", translation: "Siapa yang bersungguh-sungguh, ia akan berhasil.", source: "Mahfudzat", order: 1, status: "Aktif" },
  { id: "Q02", kind: "Al-Qur'an", arabic: "يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنْكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ", translation: "Allah akan mengangkat orang-orang yang beriman di antaramu dan orang-orang yang diberi ilmu beberapa derajat.", source: "QS. Al-Mujadilah: 11", order: 2, status: "Aktif" },
  { id: "Q03", kind: "Hadits", arabic: "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ", translation: "Sebaik-baik kalian adalah orang yang belajar Al-Qur'an dan mengajarkannya.", source: "HR. Bukhari no. 5027", order: 3, status: "Aktif" },
  { id: "Q04", kind: "Al-Qur'an", arabic: "وَقُلْ رَبِّ زِدْنِي عِلْمًا", translation: "Dan katakanlah, \"Ya Tuhanku, tambahkanlah ilmu kepadaku.\"", source: "QS. Taha: 114", order: 4, status: "Aktif" },
  { id: "Q05", kind: "Hadits", arabic: "مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ", translation: "Barang siapa menempuh jalan untuk mencari ilmu, Allah mudahkan baginya jalan menuju surga.", source: "HR. Muslim no. 2699", order: 5, status: "Aktif" },
  { id: "Q06", kind: "Al-Qur'an", arabic: "اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ", translation: "Bacalah dengan (menyebut) nama Tuhanmu yang menciptakan.", source: "QS. Al-'Alaq: 1", order: 6, status: "Aktif" },
  { id: "Q07", kind: "Hadits", arabic: "طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ", translation: "Menuntut ilmu itu wajib bagi setiap muslim.", source: "HR. Ibnu Majah no. 224", order: 7, status: "Aktif" },
  { id: "Q08", kind: "Al-Qur'an", arabic: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا", translation: "Maka sesungguhnya bersama kesulitan ada kemudahan.", source: "QS. Al-Insyirah: 5", order: 8, status: "Aktif" },
]);

export const heroQuoteSettingsStore = createStore<HeroQuoteSettings>("hero_quote_settings", {
  enabled: true,
  intervalSec: 10,
  showArabic: true,
});

export function activeHeroQuotes(quotes: HeroQuote[]) {
  return quotes
    .filter((q) => q.status === "Aktif" && q.translation.trim())
    .sort((a, b) => Number(a.order) - Number(b.order));
}
