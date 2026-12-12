import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  BookOpenCheck, Building2, ClipboardList, HeartHandshake, MessageCircle, Receipt, WalletCards, type LucideIcon,
} from "lucide-react";
import { LogoBrand } from "@/components/LogoBrand";
import { ArchFrame, KhatamPattern } from "@/components/home/ornaments";
import { useLogo } from "@/contexts/LogoContext";

import galleryQuran from "@/assets/gallery-quran.jpg";
import galleryMosque from "@/assets/gallery-mosque.jpg";
import galleryClassroom from "@/assets/gallery-classroom.jpg";

export type WelcomeAudience = "guardian" | "student" | "staff";

interface AudienceCopy {
  salam: string;
  lead: string;
  highlights: { icon: LucideIcon; text: string }[];
  photo: { src: string; alt: string };
}

const COPY: Record<WelcomeAudience, AudienceCopy> = {
  guardian: {
    salam: "Assalamu'alaikum, Bapak & Ibu wali santri.",
    lead: "Terima kasih telah menitipkan ananda kepada kami. Dari sini Anda dapat mengikuti perkembangan ananda setiap hari.",
    highlights: [
      { icon: BookOpenCheck, text: "Hafalan, nilai & kehadiran ananda" },
      { icon: Receipt, text: "Tagihan, tabungan & uang saku" },
      { icon: MessageCircle, text: "Pesan langsung dengan musyrif" },
    ],
    photo: { src: galleryQuran, alt: "Santri mengikuti halaqah Al-Qur'an" },
  },
  student: {
    salam: "Assalamu'alaikum, ananda santri.",
    lead: "Semoga hari ini penuh berkah. Lihat jadwal, setoran hafalan, dan nilaimu di satu tempat.",
    highlights: [
      { icon: BookOpenCheck, text: "Progres hafalan & target juz" },
      { icon: ClipboardList, text: "Jadwal pelajaran & nilai" },
      { icon: WalletCards, text: "Tabungan & uang saku" },
    ],
    photo: { src: galleryClassroom, alt: "Santri belajar di kelas" },
  },
  staff: {
    salam: "Assalamu'alaikum, para asatidz & pengurus.",
    lead: "Jazakumullah khairan atas khidmah Anda. Semoga setiap catatan hari ini menjadi amal jariyah.",
    highlights: [
      { icon: Building2, text: "Data santri & operasional cabang" },
      { icon: HeartHandshake, text: "Kesantrian: tahfidz, izin, klinik" },
      { icon: Receipt, text: "Keuangan, tagihan & laporan" },
    ],
    photo: { src: galleryMosque, alt: "Interior masjid pesantren" },
  },
};

function timeGreeting(h: number) {
  if (h < 4) return "Selamat malam";
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

/** Gregorian + Hijri date, e.g. "Sabtu, 28 November 2026 · 18 Jumada II 1448 H". Hijri part is omitted if unsupported. */
function useTodayLabel() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const masehi = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
  let hijri = "";
  try {
    const f = new Intl.DateTimeFormat("id-ID-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" });
    if (f.resolvedOptions().calendar.startsWith("islamic")) hijri = f.format(now).replace(/\s*(H|AH|SH)$/i, "") + " H";
  } catch {
    hijri = "";
  }
  return { masehi, hijri, greeting: timeGreeting(now.getHours()) };
}

/** Left half of the login screens: a warm, audience-specific welcome. */
export function AuthWelcomePanel({ audience }: { audience: WelcomeAudience }) {
  const reduceMotion = useReducedMotion();
  const { institutionName } = useLogo();
  const copy = COPY[audience];
  const { masehi, hijri, greeting } = useTodayLabel();
  // The arch photo fades in only once it has downloaded, so it never pops in half-drawn.
  const [photoReady, setPhotoReady] = useState(false);
  const rise = (delay: number) =>
    reduceMotion ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay: delay * 0.9, ease: [0.22, 1, 0.36, 1] as const } };

  return (
    <aside className="relative isolate hidden overflow-hidden bg-primary text-primary-foreground lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-1/2 lg:flex-col" aria-label="Selamat datang">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_90%_100%,transparent_0%,rgba(0,0,0,0.25)_55%,rgba(0,0,0,0.45)_100%)]" aria-hidden="true" />
      <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-white/[0.07]" fadeAt="85% 85%" />

      {/* arch photograph anchored to the lower right */}
      <motion.div
        className="pointer-events-none absolute -bottom-10 right-10 z-10 hidden h-[58%] w-[38%] xl:block"
        initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.98 }}
        animate={photoReady || reduceMotion ? { opacity: 1, y: 0, scale: 1 } : undefined}
        transition={{ duration: 1, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      >
        <ArchFrame className="h-full w-full">
          <img
            src={copy.photo.src}
            alt={copy.photo.alt}
            decoding="async"
            ref={(img) => {
              if (img?.complete) setPhotoReady(true);
            }}
            onLoad={() => setPhotoReady(true)}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        </ArchFrame>
      </motion.div>

      <div className="auth-fade flex items-start justify-between gap-6 px-10 pb-4 pt-8">
        <Link to="/" className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <LogoBrand size="lg" className="[&_span]:text-primary-foreground [&_.text-foreground]:text-primary-foreground [&_.text-muted-foreground]:text-primary-foreground/70" />
        </Link>
        <div className="text-right text-xs leading-relaxed text-primary-foreground/75">
          <p>{masehi}</p>
          {hijri && <p className="font-medium text-accent">{hijri}</p>}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center px-10 pb-6 xl:pr-[46%]">
        <motion.p {...rise(0.05)} lang="ar" dir="rtl" className="pt-2 text-left font-arabic text-[2.75rem] leading-[1.3] text-accent xl:text-[3.4rem]">
          أَهْلًا وَسَهْلًا
        </motion.p>
        <motion.p {...rise(0.1)} className="mt-3 flex items-center gap-3 text-sm font-medium uppercase tracking-[0.18em] text-primary-foreground/70">
          <span className="h-px w-8 bg-accent/70" aria-hidden="true" />
          {greeting}
        </motion.p>
        <motion.h2 {...rise(0.16)} className="mt-5 max-w-md font-display text-[1.9rem] font-bold leading-[1.15] xl:text-[2.2rem]">
          {copy.salam}
        </motion.h2>
        <motion.p {...rise(0.22)} className="mt-4 max-w-md text-[15px] leading-relaxed text-primary-foreground/80">
          {copy.lead}
        </motion.p>
        <motion.ul {...rise(0.28)} className="mt-6 space-y-2.5 [@media(max-height:700px)]:hidden">
          {copy.highlights.map((h) => (
            <li key={h.text} className="flex items-center gap-3 text-sm text-primary-foreground/90">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary-foreground/20 bg-primary-foreground/5">
                <h.icon className="h-4 w-4 text-accent" aria-hidden="true" />
              </span>
              {h.text}
            </li>
          ))}
        </motion.ul>
      </div>

      <p className="px-10 pb-6 text-[11px] text-primary-foreground/45">© {new Date().getFullYear()} {institutionName}</p>
    </aside>
  );
}

/** Compact welcome line for small screens, where the panel is hidden. */
export function AuthMobileGreeting() {
  const { greeting, hijri } = useTodayLabel();
  return (
    <div className="mb-6 rounded-xl border border-primary/15 bg-primary/5 px-4 py-3 lg:hidden">
      <div>
        <p lang="ar" dir="rtl" className="text-left font-arabic text-2xl leading-tight text-primary">أَهْلًا وَسَهْلًا</p>
        <p className="text-xs text-foreground/70">{greeting}{hijri && ` · ${hijri}`}</p>
      </div>
    </div>
  );
}
