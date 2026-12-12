import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, BookOpenCheck, ClipboardCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ArchFrame, KhatamPattern, Seal } from "@/components/home/ornaments";
import { useAdmissionWindow } from "@/lib/admissions";
import { fmtDate } from "@/lib/dates";
import { cn, fetchPriority } from "@/lib/utils";

import galleryQuran from "@/assets/gallery-quran.jpg";
import galleryClassroom from "@/assets/gallery-classroom.jpg";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Hand-drawn style gold underline for the emphasised words of the headline. */
function Flourish() {
  return (
    <svg viewBox="0 0 300 18" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full text-accent" aria-hidden="true" focusable="false">
      <path d="M2 13 C 60 4, 140 3, 298 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M40 16 C 110 10, 190 10, 260 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/** The highlighted wave as a three-stop timeline: registration → selection test → announcement. */
function WaveTimeline() {
  const w = useAdmissionWindow();
  const wave = w.wave;
  const headline =
    w.state === "open" ? `${wave?.wave} sedang dibuka` : w.state === "upcoming" ? `${wave?.wave} segera dibuka` : `Pendaftaran TA ${w.academicYear} segera diumumkan`;
  const stops = wave
    ? [
        { label: "Pendaftaran", value: `${fmtDate(wave.periodStart, "d MMM")} – ${fmtDate(wave.periodEnd, "d MMM yyyy")}` },
        { label: "Tes seleksi", value: fmtDate(wave.testDate, "d MMM yyyy") },
        { label: "Pengumuman", value: fmtDate(wave.resultDate, "d MMM yyyy") },
      ]
    : [];

  return (
    <div className="rounded-2xl border bg-card/90 p-5 shadow-card backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <span className={cn("relative flex h-2.5 w-2.5", w.state === "open" && "motion-safe:[&>span:first-child]:animate-ping")} aria-hidden="true">
            <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-60", w.state === "open" ? "bg-green-500" : "bg-accent")} />
            <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", w.state === "open" ? "bg-green-500" : "bg-accent")} />
          </span>
          {headline}
        </p>
        {wave && <span className="text-xs text-foreground/65">{w.state === "closed" ? "Jadwal gelombang terakhir" : wave.program}</span>}
      </div>
      {stops.length > 0 && (
        <ol className={cn("mt-4 grid grid-cols-3 gap-3", w.state === "closed" && "opacity-70")}>
          {stops.map((s, i) => (
            <li key={s.label} className="relative pt-4">
              <span className="absolute left-0 right-0 top-[5px] h-px bg-border" aria-hidden="true" />
              <span className={cn("absolute left-0 top-0 h-2.5 w-2.5 rounded-full border-2 border-card", i === 0 ? "bg-primary" : "bg-accent")} aria-hidden="true" />
              <p className="text-[11px] font-medium uppercase tracking-wider text-foreground/60">{s.label}</p>
              <p className="mt-0.5 text-sm font-semibold leading-snug text-foreground">{s.value}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function RegistrationHero({ programCount, initialCost }: { programCount: number; initialCost: number }) {
  const reduceMotion = useReducedMotion();
  const w = useAdmissionWindow();
  const rise = (delay: number) =>
    reduceMotion ? {} : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: EASE } };

  const facts = [
    { icon: BookOpenCheck, label: "Program pilihan", value: `${programCount} program` },
    { icon: ClipboardCheck, label: "Seleksi", value: "Tes tulis, baca Al-Qur'an & wawancara" },
    { icon: Wallet, label: "Biaya awal mulai", value: `Rp ${initialCost.toLocaleString("id-ID")}` },
  ];

  return (
    <section className="relative isolate overflow-hidden border-b bg-background" aria-labelledby="psb-title">
      <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-primary/[0.07]" fadeAt="88% 35%" />
      <div className="absolute -right-40 -top-40 -z-10 h-[34rem] w-[34rem] rounded-full bg-primary/[0.06] blur-3xl" aria-hidden="true" />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-14 pt-12 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:pt-16">
        {/* ── copy ── */}
        <div className="lg:col-span-6">
          <motion.p {...rise(0)} className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <span className="h-px w-8 bg-accent" aria-hidden="true" />
            Penerimaan santri baru · TA {w.academicYear}
          </motion.p>

          <motion.h1
            {...rise(0.06)}
            id="psb-title"
            className="mt-6 font-display text-[2.6rem] font-bold leading-[1.08] tracking-tight text-foreground sm:text-[3.4rem] lg:text-[3.9rem]"
          >
            Langkah pertama ananda menuju{" "}
            <span className="relative inline-block whitespace-nowrap italic text-primary">
              ilmu dan adab
              <Flourish />
            </span>
            .
          </motion.h1>

          <motion.p {...rise(0.12)} className="mt-7 max-w-xl text-base leading-relaxed text-foreground/75 sm:text-lg">
            Seluruh pendaftaran dilakukan daring — isi formulir, unggah berkas, lalu ikuti tes seleksi dan wawancara bersama orang tua.
            Tim PSB mendampingi Bapak/Ibu di setiap langkah.
          </motion.p>

          <motion.div {...rise(0.18)} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-12 gap-2 px-6 text-base font-semibold shadow-lg shadow-primary/20">
              <Link to="/registration/form" state={{ from: "registration" }}>
                Isi formulir pendaftaran <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
              <a href="#steps">Lihat alur &amp; syarat</a>
            </Button>
          </motion.div>

          <motion.div {...rise(0.24)} className="mt-8 max-w-xl">
            <WaveTimeline />
          </motion.div>
        </div>

        {/* ── composed photographs ── */}
        <motion.div
          className="relative lg:col-span-6"
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
        >
          <div className="relative mx-auto aspect-[5/6] w-full max-w-[30rem] lg:ml-auto lg:mr-0">
            {/* soft green arch "wall" behind the photo */}
            <div className="absolute inset-y-6 left-[18%] right-0 rounded-t-full bg-primary/[0.08]" aria-hidden="true" />

            <ArchFrame className="absolute right-[4%] top-0 h-[92%] w-[70%]">
              <img
                src={galleryQuran}
                alt="Santriwati membaca Al-Qur'an bersama dalam halaqah"
                width={800}
                height={1000}
                {...fetchPriority("high")}
                className="h-full w-full object-cover"
              />
            </ArchFrame>

            <figure className="absolute bottom-0 left-0 w-[52%] overflow-hidden rounded-2xl border-[6px] border-background bg-card shadow-xl">
              <img src={galleryClassroom} alt="Kegiatan belajar di kelas" width={600} height={450} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              <figcaption className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-foreground">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                Kelas diniyah & umum
              </figcaption>
            </figure>

            <Seal
              text="PESANTREN AL-HIKMAH · SEJAK 1985 · "
              className="absolute left-[8%] top-[6%] h-24 w-24 drop-shadow-md motion-safe:animate-[spin_48s_linear_infinite] sm:h-28 sm:w-28"
            />
          </div>
        </motion.div>
      </div>

      {/* facts strip */}
      <div className="mx-auto max-w-7xl px-4 pb-12 lg:px-8">
        <dl className="grid gap-4 border-t pt-6 sm:grid-cols-3">
          {facts.map((f) => (
            <div key={f.label} className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <f.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <dt className="text-xs text-foreground/60">{f.label}</dt>
                <dd className="text-sm font-semibold text-foreground">{f.value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
