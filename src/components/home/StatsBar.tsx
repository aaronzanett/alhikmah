import { useEffect, useMemo, useRef } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { getIconComponent } from "@/lib/iconMap";
import { EASE_OUT } from "@/lib/motion";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { normalizeStat, statsStore, type HomeStat } from "@/data/homeContentData";

const DURATION = 1; // seconds — counting and fading finish together
const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

const colsMd: Record<number, string> = {
  1: "md:grid-cols-1", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-4", 5: "md:grid-cols-5", 6: "md:grid-cols-6",
};

/** Counts from 0 to `value` once `start` turns true. Writes straight to the DOM, so no re-render per frame. */
function CountUp({ value, suffix, start, delay }: { value: number; suffix: string; start: boolean; delay: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = fmt(value);
      return;
    }
    if (!start) return;
    const controls = animate(0, value, {
      duration: DURATION,
      delay,
      ease: EASE_OUT,
      onUpdate: (v) => { el.textContent = fmt(v); },
    });
    return () => controls.stop();
  }, [value, start, delay, reduce]);

  const tail = suffix ? <span className="ml-0.5 text-accent">{suffix}</span> : null;
  // An invisible copy of the final figure reserves the width, so the layout never jumps while counting;
  // the suffix rides along with the live digits.
  return (
    <span className="inline-grid tabular-nums">
      <span className="invisible col-start-1 row-start-1">{fmt(value)}{tail}</span>
      <span className="col-start-1 row-start-1 text-center lg:text-left">
        <span ref={ref}>{reduce ? fmt(value) : "0"}</span>
        {tail}
      </span>
    </span>
  );
}

function StatItem({ stat, index, start, spanFull }: { stat: HomeStat; index: number; start: boolean; spanFull: boolean }) {
  const reduce = useReducedMotion();
  const Icon = getIconComponent(stat.iconKey);
  const delay = index * 0.08;
  return (
    // The cell keeps a solid background (so the hairline dividers never show through); only its contents fade.
    <div className={cn("bg-card px-4 py-6 sm:py-7 lg:px-6", spanFull && "col-span-2 md:col-span-1")}>
    <motion.div
      className="flex flex-col items-center gap-3 text-center lg:flex-row lg:gap-4 lg:text-left"
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={start || reduce ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: DURATION, delay, ease: EASE_OUT }}
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/10">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        {/* Screen readers get the final figure once; the animated digits are hidden from them. */}
        <p className="sr-only">{fmt(stat.value)}{stat.suffix} {stat.label}</p>
        <p className="font-display text-3xl font-bold leading-none text-foreground sm:text-[2.1rem]" aria-hidden="true">
          <CountUp value={stat.value} suffix={stat.suffix} start={start} delay={delay} />
        </p>
        <p className="mt-1.5 text-sm text-foreground/65" aria-hidden="true">{stat.label}</p>
      </div>
    </motion.div>
    </div>
  );
}

/** Figures card overlapping the bottom of the hero; edited from Admin › Tentang & Fasilitas › Statistik. */
export function StatsBar() {
  const raw = useStore(statsStore);
  const stats = useMemo(() => raw.map(normalizeStat).filter((s) => s.status === "Aktif").sort((a, b) => a.order - b.order), [raw]);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  if (stats.length === 0) return null;
  const odd = stats.length % 2 === 1;

  return (
    <section className="relative z-10 -mt-12" aria-label="Pesantren dalam angka">
      <div className="mx-auto max-w-6xl px-4 lg:px-8">
        <div ref={ref} className="relative overflow-hidden rounded-3xl border bg-card shadow-xl shadow-primary/[0.06]">
          <span className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent" aria-hidden="true" />
          <div className={cn("grid grid-cols-2 gap-px bg-border/70", colsMd[Math.min(stats.length, 6)])}>
            {stats.map((s, i) => (
              <StatItem key={s.id} stat={s} index={i} start={inView} spanFull={odd && i === stats.length - 1} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
