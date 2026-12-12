import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/Reveal";
import { Eyebrow } from "@/components/site/SiteBlocks";
import { getIconComponent } from "@/lib/iconMap";
import { FROM_REGISTRATION } from "@/lib/admissions";
import { cn } from "@/lib/utils";
import type { AlurItem } from "@/data/registrationData";

// ─── Alur pendaftaran ──────────────────────────────────
/** Line across the viewport (as a fraction of its height) that a step must pass to count as reached. */
const READ_LINE = 0.55;

/**
 * Tracks how far the reader has scrolled through the steps: every step whose marker has passed
 * the reading line is "reached", the last of those is "active". Works for any number of steps.
 */
function useStepProgress(count: number) {
  const listRef = useRef<HTMLOListElement>(null);
  const markerRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [reached, setReached] = useState(0);
  const { scrollYProgress } = useScroll({ target: listRef, offset: [`start ${READ_LINE * 100}%`, `end ${READ_LINE * 100}%`] });

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = window.innerHeight * READ_LINE;
      let n = 0;
      markerRefs.current.slice(0, count).forEach((el) => {
        if (el && el.getBoundingClientRect().top + el.offsetHeight / 2 <= line) n += 1;
      });
      setReached(n);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [count]);

  return { listRef, markerRefs, reached, scrollYProgress };
}

export function RegistrationSteps({ steps }: { steps: AlurItem[] }) {
  const reduce = useReducedMotion();
  const { listRef, markerRefs, reached, scrollYProgress } = useStepProgress(steps.length);
  const fill = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const active = Math.max(0, reached - 1);
  const current = steps[active];

  return (
    <section id="steps" className="scroll-mt-20 py-20 lg:py-28" aria-labelledby="steps-title">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 lg:grid-cols-12 lg:gap-16 lg:px-8">
        {/* sticky intro + live progress */}
        <div className="lg:col-span-4">
          <Reveal className="lg:sticky lg:top-28">
            <Eyebrow>Alur Pendaftaran</Eyebrow>
            <h2 id="steps-title" className="mt-4 text-balance font-display text-3xl font-bold leading-[1.15] text-foreground md:text-4xl lg:text-[2.75rem]">
              {steps.length} langkah menuju pesantren
            </h2>
            <p className="mt-4 text-pretty leading-relaxed text-foreground/70">
              Prosesnya runtut dan transparan. Setiap langkah dikabarkan lewat email & WhatsApp, dan tim PSB siap membantu bila ada kendala.
            </p>

            <div className="mt-8 hidden rounded-2xl border bg-card p-5 shadow-card lg:block" aria-hidden="true">
              <div className="flex items-baseline justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary/80">Langkah</p>
                <p className="font-display text-sm tabular-nums text-foreground/60">
                  <span className="text-2xl font-bold text-primary">{reached === 0 ? 1 : active + 1}</span> / {steps.length}
                </p>
              </div>
              <p className="mt-1 min-h-[1.5rem] truncate font-semibold text-foreground">{current?.title}</p>
              <div className="mt-4 flex gap-1.5">
                {steps.map((s, i) => (
                  <span
                    key={s.id}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors duration-500",
                      i < reached ? "bg-primary" : "bg-muted",
                      i === active && reached > 0 && "bg-accent",
                    )}
                  />
                ))}
              </div>
              <Button asChild className="mt-5 h-11 w-full gap-2">
                <Link to="/registration/form" state={FROM_REGISTRATION} tabIndex={-1}>Mulai langkah 1 <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </Button>
            </div>
          </Reveal>
        </div>

        {/* timeline */}
        <ol ref={listRef} className="relative lg:col-span-8">
          {/* base track + scroll-driven fill */}
          <span className="absolute bottom-6 left-[1.375rem] top-6 w-px bg-border sm:left-[1.625rem]" aria-hidden="true" />
          <motion.span
            className="absolute bottom-6 left-[1.375rem] top-6 w-0.5 -translate-x-[0.5px] origin-top rounded-full bg-gradient-to-b from-primary via-primary to-accent sm:left-[1.625rem]"
            style={{ scaleY: reduce ? scrollYProgress : fill }}
            aria-hidden="true"
          />
          {steps.map((phase, i) => {
            const Icon = getIconComponent(phase.iconKey);
            const last = i === steps.length - 1;
            const isReached = i < reached;
            const isActive = isReached && i === active;
            return (
              <Reveal as="li" key={phase.id} className={cn("relative grid grid-cols-[2.75rem_1fr] gap-4 sm:grid-cols-[3.25rem_1fr] sm:gap-6", !last && "pb-6")}>
                <span
                  ref={(el) => { markerRefs.current[i] = el; }}
                  className={cn(
                    "relative z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 font-display text-lg font-bold transition-[background-color,border-color,color,box-shadow,transform] duration-500 sm:h-[3.25rem] sm:w-[3.25rem] sm:text-xl",
                    isReached ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground/45",
                    isActive && "scale-110 shadow-[0_0_0_6px_hsl(var(--accent)/0.25)]",
                  )}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <article
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "group rounded-2xl border bg-card p-5 shadow-card transition-[box-shadow,border-color,opacity] duration-500 sm:p-6",
                    isActive ? "border-primary/40 shadow-card-hover" : "hover:border-primary/25",
                    !isReached && "opacity-80",
                  )}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className={cn("text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors duration-500", isReached ? "text-primary" : "text-foreground/55")}>
                        Langkah {i + 1}
                      </p>
                      <h3 className="mt-1 font-display text-xl font-bold leading-snug text-foreground">{phase.title}</h3>
                    </div>
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-500",
                        isActive ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-foreground/70">{phase.desc}</p>
                  {phase.details.length > 0 && (
                    <ul className="mt-4 grid gap-x-5 gap-y-2 border-t pt-4 sm:grid-cols-2">
                      {phase.details.map((d) => (
                        <li key={d} className="flex items-start gap-2 text-sm text-foreground/80">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                          {d}
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export { RegistrationSchedule } from "@/components/registration/ScheduleSection";
