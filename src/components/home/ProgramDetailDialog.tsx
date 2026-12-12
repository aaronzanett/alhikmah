import { Link } from "react-router-dom";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KhatamPattern } from "@/components/home/ornaments";
import { resolveProgramImage, type ProgramItem } from "@/data/programsData";
import { getIconComponent } from "@/lib/iconMap";
import { programNotice, useAdmissionWindow, useProgramAdmissions } from "@/lib/admissions";
import { cn } from "@/lib/utils";

/** Link state so the registration form's back button returns to the program section. */
const FROM_PROGRAMS = { from: "programs" } as const;

import { EASE_OUT } from "@/lib/motion";

/**
 * Wide program detail: photo on the left (top on phones), full description on the right,
 * with arrows to browse the other programs in the current filter without closing.
 */
export function ProgramDetailDialog({ programs, index, onIndex, onClose }: {
  programs: ProgramItem[];
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const program = index !== null ? programs[index] : undefined;
  const count = programs.length;
  const go = (d: number) => index !== null && onIndex((index + d + count) % count);

  return (
    <DialogPrimitive.Root open={!!program} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-500 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-300" />
        {/* Centred by a flex frame (not translate), so the scale animation grows from the true centre. */}
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-3">
        <DialogPrimitive.Content
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(1);
            if (e.key === "ArrowLeft") go(-1);
          }}
          className="pointer-events-auto relative flex max-h-[92vh] w-full max-w-5xl origin-center flex-col overflow-hidden rounded-3xl bg-card shadow-2xl outline-none ease-[cubic-bezier(0.22,1,0.36,1)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.94] data-[state=open]:duration-500 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-[0.97] data-[state=closed]:duration-200 md:h-[min(40rem,92vh)] md:flex-row"
        >
          <DialogPrimitive.Close
            className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:right-4 md:top-4 md:bg-muted md:text-foreground md:hover:bg-muted/70 md:focus-visible:ring-ring"
            aria-label="Tutup detail program"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </DialogPrimitive.Close>

          {program && <DetailBody program={program} index={index ?? 0} count={count} reduce={!!reduce} onPrev={() => go(-1)} onNext={() => go(1)} />}
        </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function DetailBody({ program, index, count, reduce, onPrev, onNext }: {
  program: ProgramItem;
  index: number;
  count: number;
  reduce: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const Icon = getIconComponent(program.iconKey);
  const admission = useProgramAdmissions().find((a) => a.id === program.id);
  // Live from the schedule and program settings (Admin › Info Pendaftaran); decides the notice and the buttons.
  const line = programNotice(admission, useAdmissionWindow());
  const facts = [
    { icon: Users, label: "Jenjang", value: program.level },
    { icon: Clock, label: "Durasi", value: program.duration },
    { icon: CalendarDays, label: "Jadwal", value: program.schedule },
  ].filter((f) => f.value);
  const swap = reduce
    ? {}
    : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, transition: { duration: 0.12 } }, transition: { duration: 0.4, ease: EASE_OUT } };

  return (
    <>
      {/* ── photo ── */}
      <div className="relative h-52 shrink-0 overflow-hidden bg-primary sm:h-64 md:h-auto md:w-[44%]">
        <AnimatePresence initial={false}>
          <motion.img
            key={program.id}
            src={resolveProgramImage(program.image)}
            alt={`Kegiatan program ${program.title}`}
            className="absolute inset-0 h-full w-full object-cover"
            initial={reduce ? false : { opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
          />
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" aria-hidden="true" />
        <KhatamPattern className="absolute inset-0 h-full w-full text-white/[0.08]" fadeAt="100% 100%" />

        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white md:p-7">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 backdrop-blur md:h-14 md:w-14">
              <Icon className="h-6 w-6 text-accent md:h-7 md:w-7" aria-hidden="true" />
            </span>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur">{program.category}</span>
              {program.badge && <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-accent-foreground">{program.badge}</span>}
            </div>
          </div>
          <span className="font-display text-sm tabular-nums text-white/80" aria-hidden="true">
            {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
        </div>
      </div>

      {/* ── details ── */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto p-6 sm:p-8 lg:p-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={program.id} {...swap}>
              <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                <span className="h-px w-8 bg-accent" aria-hidden="true" />
                Program {program.category}
              </p>
              <DialogPrimitive.Title className="mt-3 pr-10 font-display text-3xl font-bold leading-tight text-foreground lg:text-[2.2rem]">
                {program.title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-3 text-base leading-relaxed text-foreground/75">{program.description}</DialogPrimitive.Description>

              <p
                role="status"
                className={cn(
                  "mt-5 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium",
                  line.tone === "open" ? "border-success/30 bg-success/[0.07] text-foreground" : line.tone === "soon" ? "border-accent/45 bg-accent/10 text-foreground" : "bg-muted/50 text-foreground/70",
                )}
              >
                <span className={cn("h-2 w-2 shrink-0 rounded-full", line.tone === "open" ? "bg-success motion-safe:animate-pulse" : line.tone === "soon" ? "bg-accent" : "bg-foreground/30")} aria-hidden="true" />
                {line.text}
              </p>

              {facts.length > 0 && (
                <dl className="mt-6 grid gap-3 sm:grid-cols-3">
                  {facts.map((f) => (
                    <div key={f.label} className="rounded-xl border bg-muted/40 p-3.5">
                      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-foreground/60">
                        <f.icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> {f.label}
                      </dt>
                      <dd className="mt-1 text-sm font-semibold leading-snug text-foreground">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {program.overview && (
                <section className="mt-7">
                  <h3 className="text-sm font-bold text-foreground">Bagaimana program berjalan</h3>
                  <p className="mt-2 text-sm leading-relaxed text-foreground/75">{program.overview}</p>
                </section>
              )}

              <div className="mt-7 grid gap-7 sm:grid-cols-2">
                {program.highlights.length > 0 && (
                  <section>
                    <h3 className="text-sm font-bold text-foreground">Keunggulan</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {program.highlights.map((h) => (
                        <li key={h} className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">{h}</li>
                      ))}
                    </ul>
                  </section>
                )}
                {program.outcomes.length > 0 && (
                  <section>
                    <h3 className="text-sm font-bold text-foreground">Target capaian</h3>
                    <ul className="mt-3 space-y-2">
                      {program.outcomes.map((o) => (
                        <li key={o} className="flex items-start gap-2 text-sm text-foreground/80">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/20">
                            <Check className="h-3 w-3 text-[hsl(38_70%_28%)] dark:text-accent" aria-hidden="true" />
                          </span>
                          {o}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* ── footer ── */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t bg-card/95 px-4 py-3 sm:px-8 sm:py-4 lg:px-10">
          {count > 1 ? (
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="icon" className="h-10 w-10 rounded-full" onClick={onPrev} aria-label="Program sebelumnya">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button type="button" variant="outline" size="icon" className="h-10 w-10 rounded-full" onClick={onNext} aria-label="Program berikutnya">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          ) : <span />}
          <div className="flex gap-2">
            {/* No registration buttons while registration is not open: the notice above says when it opens. */}
            {line.canRegister && (
              <>
                <Button asChild variant="outline" className="hidden h-11 sm:inline-flex">
                  <Link to="/registration#steps">Alur pendaftaran</Link>
                </Button>
                <Button asChild className="h-11 gap-2 px-5">
                  {admission ? (
                    <Link to={`/registration/form?program=${encodeURIComponent(program.id)}`} state={FROM_PROGRAMS}>Daftar program ini <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                  ) : (
                    // Co-curricular programs are joined after enrolment, through any PSB track.
                    <Link to="/registration/form" state={FROM_PROGRAMS}>Daftar santri baru <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
