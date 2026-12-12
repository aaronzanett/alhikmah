import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, fetchPriority } from "@/lib/utils";
import { useAdmissionWindow } from "@/lib/admissions";
import { ARCH_PATH, KhatamPattern } from "@/components/home/ornaments";
import { fmtDate } from "@/lib/dates";

import { useStore } from "@/lib/store";
import { activeHeroSlides, heroSlideStore, HERO_ASSETS } from "@/data/heroData";
import { QuoteRotator } from "@/components/home/QuoteRotator";

/** Used only if every slide is deactivated in the admin, so the hero never shows an empty arch. */
const FALLBACK_PHOTOS = [
  { src: HERO_ASSETS["hero-pesantren"].src, alt: "Kampus Pesantren Al-Hikmah", caption: "Kampus & asrama" },
];

const ROTATE_MS = 7000;
/** Crossfade length and the slower "settle" drift of each photo. */
const FADE_MS = 1600;
const DRIFT_MS = 9000;

/** Admissions status derived from the published schedule, so the hero never advertises a closed wave. */
function useAdmissionStatus() {
  const w = useAdmissionWindow();
  return useMemo(() => {
    if (w.state === "open" && w.wave) return { tone: "open" as const, title: `${w.wave.wave} dibuka`, detail: `Pendaftaran ditutup ${fmtDate(w.wave.periodEnd)}`, program: w.wave.program };
    if (w.state === "upcoming" && w.wave) return { tone: "soon" as const, title: `${w.wave.wave} segera dibuka`, detail: `Mulai ${fmtDate(w.wave.periodStart)}`, program: w.wave.program };
    return { tone: "soon" as const, title: `Tahun ajaran ${w.academicYear}`, detail: "Jadwal gelombang segera diumumkan", program: "Tahfidz · Reguler · Bahasa" };
  }, [w]);
}

function ArchGallery() {
  const reduceMotion = useReducedMotion();
  const clipId = `arch-${useId().replace(/:/g, "")}`;
  const storedSlides = useStore(heroSlideStore);
  const photos = useMemo(() => {
    const active = activeHeroSlides(storedSlides);
    return active.length ? active : FALLBACK_PHOTOS;
  }, [storedSlides]);
  const count = photos.length;

  const [view, setView] = useState({ index: 0, prev: -1, dir: 1 });
  const [hovering, setHovering] = useState(false);
  const [settled, setSettled] = useState(false);
  const index = view.index % count;
  // Rotation is driven by the active progress segment's CSS animation: hovering pauses it in place,
  // and the photo advances when it finishes — so the bar and the timer can never disagree.
  const autoplay = !reduceMotion && count > 1;

  const go = useCallback(
    (to: number, dir: 1 | -1) =>
      setView((v) => {
        const target = ((to % count) + count) % count;
        return target === v.index % count ? v : { index: target, prev: v.index % count, dir };
      }),
    [count],
  );
  const next = useCallback(() => go(index + 1, 1), [go, index]);
  const prev = useCallback(() => go(index - 1, -1), [go, index]);

  // Let the first photo drift in after mount, and warm the cache so crossfades never flash.
  useEffect(() => {
    const raf = requestAnimationFrame(() => setSettled(true));
    photos.forEach((p) => {
      const img = new Image();
      img.src = p.src;
    });
    return () => cancelAnimationFrame(raf);
  }, [photos]);

  // Swipe on touch screens.
  const swipeStart = useRef<number | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") swipeStart.current = e.clientX;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (swipeStart.current === null) return;
    const dx = e.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
  };

  const current = photos[index];

  return (
    <figure
      className="relative mx-auto w-full max-w-[26rem] lg:mr-0 lg:max-w-[25rem]"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setHovering(true)}
      onBlurCapture={() => setHovering(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") next();
        if (e.key === "ArrowLeft") prev();
      }}
      aria-roledescription="galeri foto"
      aria-label="Suasana Pesantren Al-Hikmah"
    >
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path d={ARCH_PATH} />
        </clipPath>
      </svg>

      <div className="relative aspect-[4/5]">
        {/* gold outline arch, offset like an inlaid frame */}
        <svg
          viewBox="0 0 1 1"
          preserveAspectRatio="none"
          className="absolute inset-0 translate-x-3 -translate-y-3 sm:translate-x-4 sm:-translate-y-4 text-accent/70"
          aria-hidden="true"
          focusable="false"
        >
          <path d={ARCH_PATH} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>

        <div
          className="absolute inset-0 touch-pan-y bg-black/30"
          style={{ clipPath: `url(#${clipId})` }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        >
          {/*
            Layered crossfade: the incoming photo fades in ON TOP of the outgoing one (which stays fully
            visible underneath), so there is never a dip to black. Each photo also settles from a slight
            zoom + directional offset over a long ease, giving a slow, calm drift.
          */}
          {photos.map((p, i) => {
            const isActive = i === index;
            const isPrev = i === view.prev;
            const rest = isActive && settled;
            return (
              <img
                key={`${p.src}-${i}`}
                src={p.src}
                alt={isActive ? p.alt : ""}
                aria-hidden={!isActive}
                width={800}
                height={1000}
                {...fetchPriority(i === 0 ? "high" : "auto")}
                loading={i === 0 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                className={cn(
                  "absolute inset-0 h-full w-full select-none object-cover",
                  isActive ? "z-20 opacity-100" : isPrev ? "z-10 opacity-100" : "z-0 opacity-0",
                )}
                style={{
                  transitionProperty: "opacity, transform",
                  transitionTimingFunction: "cubic-bezier(0.33, 0, 0.2, 1), cubic-bezier(0.16, 1, 0.3, 1)",
                  transitionDuration: reduceMotion ? "0ms, 0ms" : `${FADE_MS}ms, ${DRIFT_MS}ms`,
                  transform: reduceMotion || rest || isPrev ? "scale(1)" : `scale(1.08) translateX(${view.dir * 2.5}%)`,
                  willChange: isActive || isPrev ? "opacity, transform" : undefined,
                }}
              />
            );
          })}
          <div className="absolute inset-x-0 bottom-0 z-30 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
          <figcaption className="absolute bottom-4 left-5 right-5 z-30 flex items-end justify-between gap-3 text-white">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={current.caption + index}
                className="text-sm font-medium"
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                aria-live="polite"
              >
                {current.caption}
              </motion.span>
            </AnimatePresence>
            <span className="font-display text-lg tabular-nums text-white/80" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
              <span className="text-white/45"> / {String(count).padStart(2, "0")}</span>
            </span>
          </figcaption>
        </div>
      </div>

      {/* controls: previous · one segment per photo · next */}
      {count > 1 && (
        <div className="mt-5 flex items-center gap-3">
          <ArrowButton label="Foto sebelumnya" onClick={prev}>
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </ArrowButton>
          <div className="flex flex-1 gap-1.5" role="group" aria-label="Pilih foto">
            {photos.map((p, i) => (
              <button
                key={`${p.src}-${i}`}
                type="button"
                onClick={() => go(i, i > index ? 1 : -1)}
                aria-label={`Tampilkan foto ${i + 1}: ${p.caption}`}
                aria-current={i === index ? "true" : undefined}
                className="group relative h-11 flex-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-white/20 transition-colors group-hover:bg-white/35">
                  <span
                    key={`${i}-${index}`}
                    className={cn(
                      "block h-full w-full origin-left rounded-full bg-accent",
                      i > index && "scale-x-0",
                      i === index && autoplay && "animate-[hero-progress_linear_forwards]",
                    )}
                    style={
                      i === index && autoplay
                        ? { animationDuration: `${ROTATE_MS}ms`, animationPlayState: hovering ? "paused" : "running" }
                        : undefined
                    }
                    onAnimationEnd={i === index && autoplay ? next : undefined}
                  />
                </span>
              </button>
            ))}
          </div>
          <ArrowButton label="Foto berikutnya" onClick={next}>
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </ArrowButton>
        </div>
      )}
    </figure>
  );
}

function ArrowButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 text-white/85 transition-[background-color,color,transform] duration-200 hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      {children}
    </button>
  );
}

function AdmissionCard({ className }: { className?: string }) {
  const status = useAdmissionStatus();
  return (
    <div className={cn("rounded-2xl border bg-card p-5 text-card-foreground shadow-xl", className)}>
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/70">
        <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        Penerimaan santri baru
      </div>
      <p className="mt-2 flex items-center gap-2 text-base font-semibold">
        <span className={cn("h-2 w-2 shrink-0 rounded-full", status.tone === "open" ? "bg-green-500" : "bg-accent")} aria-hidden="true" />
        {status.title}
      </p>
      <p className="mt-0.5 text-sm text-foreground/75">{status.detail}</p>
      <p className="mt-0.5 text-xs text-foreground/70">{status.program}</p>
      <Link
        to="/registration"
        className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary dark:text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
      >
        Lihat syarat & alur <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function Hero() {
  const reduceMotion = useReducedMotion();
  // "Daftar santri baru" only while a wave is open; otherwise "Lihat program" leads.
  const registrationOpen = useAdmissionWindow().state === "open";
  const rise = (delay: number) =>
    reduceMotion
      ? {}
      : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as const } };

  return (
    <section id="home" className="relative isolate overflow-hidden bg-primary text-primary-foreground" aria-labelledby="hero-title">
      {/* depth: darken the brand green toward the edges, then a crisp khatam lattice on the image side */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_85%_10%,transparent_0%,rgba(0,0,0,0.28)_55%,rgba(0,0,0,0.45)_100%)]" aria-hidden="true" />
      <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-white/[0.07]" />

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-24 pt-12 sm:pt-16 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-28 lg:pt-12">
        {/* ── copy ── */}
        <div className="lg:col-span-7">
          <QuoteRotator className="max-w-2xl" />

          <motion.h1
            {...rise(0.08)}
            id="hero-title"
            className="mt-6 font-display text-[2.6rem] font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-[3.9rem]"
          >
            Mencetak generasi <span className="italic text-accent">Qur&apos;ani</span> yang berilmu dan berakhlak.
          </motion.h1>

          <motion.p {...rise(0.16)} className="mt-5 max-w-xl text-base leading-relaxed text-primary-foreground/80 sm:text-lg">
            Sejak 1985, Pesantren Al-Hikmah memadukan tahfidz, kitab kuning, dan kurikulum nasional dalam kehidupan asrama
            yang membentuk adab, kemandirian, dan cinta ilmu.
          </motion.p>

          <motion.div {...rise(0.24)} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            {registrationOpen ? (
              <>
                <Button asChild size="lg" className="h-12 gap-2 bg-accent px-6 text-base font-semibold text-accent-foreground shadow-lg shadow-black/20 hover:bg-accent/90">
                  <Link to="/registration/form" state={{ from: "home" }}>
                    Daftar santri baru <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 border-primary-foreground/30 bg-transparent px-6 text-base text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <a href="#programs">Lihat program</a>
                </Button>
              </>
            ) : (
              <Button asChild size="lg" className="h-12 gap-2 bg-accent px-6 text-base font-semibold text-accent-foreground shadow-lg shadow-black/20 hover:bg-accent/90">
                <a href="#programs">
                  Lihat program <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </Button>
            )}
          </motion.div>

          <motion.div {...rise(0.32)} className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-primary-foreground/15 pt-6 text-sm text-primary-foreground/75">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center gap-2 font-medium text-primary-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
            >
              <UserRound className="h-4 w-4 text-accent" aria-hidden="true" />
              Wali santri? Masuk ke portal
            </Link>
            <span className="hidden h-4 w-px bg-primary-foreground/25 sm:block" aria-hidden="true" />
            <span>Tahfidz · Diniyah · Kurikulum Nasional · Bahasa Arab &amp; Inggris</span>
          </motion.div>
        </div>

        {/* ── arch gallery + admissions ── */}
        <motion.div
          className="relative lg:col-span-5"
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <ArchGallery />
          <AdmissionCard className="mx-auto mt-6 max-w-[26rem] lg:absolute lg:-left-6 lg:bottom-28 lg:mx-0 lg:mt-0 lg:w-64 xl:-left-10" />
        </motion.div>
      </div>
    </section>
  );
}
