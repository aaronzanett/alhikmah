import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarClock, CalendarX2, Hourglass, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KhatamPattern } from "@/components/home/ornaments";
import { Reveal } from "@/components/site/Reveal";
import { SectionHeading } from "@/components/site/SiteBlocks";
import { cn } from "@/lib/utils";
import {
  FROM_REGISTRATION, academicYearFor, inDays, programStateLabel, summarizeAdmissions, todayIso, useProgramAdmissions,
  type AdmissionSummary, type ProgramAdmission, type ProgramState, type WaveState, type WaveView,
} from "@/lib/admissions";
import { formatDateDisplay } from "@/data/registrationData";

// ─── Labels & colours shared by the notice, tabs and timeline ───
const waveStateLabel: Record<WaveState, string> = { open: "Dibuka", upcoming: "Segera", ended: "Selesai", closed: "Ditutup" };
const dotColor: Record<ProgramState | WaveState, string> = {
  open: "bg-success",
  upcoming: "bg-accent",
  ended: "bg-foreground/25",
  closed: "bg-destructive/70",
  unscheduled: "bg-foreground/25",
};
const pillStyle: Record<WaveState, string> = {
  open: "bg-success/15 text-success",
  upcoming: "bg-accent/20 text-[hsl(38_70%_28%)] dark:text-accent",
  ended: "bg-muted text-foreground/60",
  closed: "bg-destructive/10 text-destructive",
};

const shortDate = (iso: string) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" }) : "-";

// ─── Live notice ───────────────────────────────────────
function NoticeLink({ program, onSelect }: { program: ProgramAdmission; onSelect: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(program.id)}
      className="font-semibold text-foreground underline decoration-accent/60 decoration-2 underline-offset-[3px] transition-colors hover:decoration-accent"
    >
      {program.title}
    </button>
  );
}

/**
 * The yellow notice above the schedule. It always reflects today's situation: which program
 * closes first, which opens next, or that every program is closed.
 */
export function AdmissionNotice({ summary, onSelect }: { summary: AdmissionSummary; onSelect: (id: string) => void }) {
  const { kind, closingSoonest, openingNext, open, closed } = summary;
  const committeeClosed = closed.filter((p) => p.state === "closed");
  const nextYear = academicYearFor(`${todayIso().slice(0, 4)}-07-01`);

  const Icon = kind === "open" ? Hourglass : kind === "upcoming" ? CalendarClock : CalendarX2;
  const title =
    kind === "open"
      ? open.length === 1 ? "Pendaftaran sedang dibuka untuk 1 program" : `Pendaftaran sedang dibuka untuk ${open.length} program`
      : kind === "upcoming" ? "Pendaftaran belum dibuka" : "Seluruh program sedang ditutup";

  return (
    <div role="status" className="mb-8 flex items-start gap-3.5 rounded-2xl border border-accent/45 bg-accent/10 p-4 text-sm text-foreground sm:p-5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/25 text-[hsl(38_70%_28%)] dark:text-accent">
        <Icon className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5 leading-relaxed">
        <p className="font-display text-base font-bold text-foreground">{title}</p>

        {kind === "open" && closingSoonest?.current && (
          <p className="text-foreground/80">
            Segera daftar: <NoticeLink program={closingSoonest} onSelect={onSelect} /> ({closingSoonest.current.wave}) ditutup{" "}
            <strong className="font-semibold text-foreground">{formatDateDisplay(closingSoonest.current.periodEnd)}</strong>
            <span className="ml-1.5 inline-flex rounded-full bg-accent/25 px-2 py-0.5 text-xs font-semibold text-[hsl(38_70%_25%)] dark:text-accent">
              {inDays(closingSoonest.current.days)}
            </span>
          </p>
        )}

        {openingNext?.next && openingNext.state !== "open" && (
          <p className="text-foreground/80">
            {kind === "open" ? "Berikutnya: " : ""}
            <NoticeLink program={openingNext} onSelect={onSelect} /> ({openingNext.next.wave}) dibuka mulai{" "}
            <strong className="font-semibold text-foreground">{formatDateDisplay(openingNext.next.periodStart)}</strong>
            <span className="ml-1.5 inline-flex rounded-full bg-background/70 px-2 py-0.5 text-xs font-semibold text-foreground/70">
              {inDays(openingNext.next.days)}
            </span>
          </p>
        )}

        {kind === "closed" && (
          <p className="text-foreground/80">
            Jadwal pendaftaran TA {nextYear} akan segera diumumkan. Pantau halaman ini atau hubungi panitia PSB.
          </p>
        )}

        {committeeClosed.length > 0 && kind !== "closed" && (
          <p className="text-xs text-foreground/65">
            Ditutup sementara: {committeeClosed.map((p) => p.title).join(", ")}.
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Wave timeline ─────────────────────────────────────
function WaveNode({ wave, last, highlight }: { wave: WaveView; last: boolean; highlight: boolean }) {
  const stops = [
    { label: "Pendaftaran", value: `${shortDate(wave.periodStart)} – ${formatDateDisplay(wave.periodEnd)}` },
    { label: "Tes seleksi", value: formatDateDisplay(wave.testDate) },
    { label: "Pengumuman", value: formatDateDisplay(wave.resultDate) },
  ];
  const faded = wave.state === "ended" || wave.state === "closed";
  return (
    <li className={cn("relative grid grid-cols-[1.75rem_1fr] gap-3 sm:gap-4", !last && "pb-5")}>
      {/* rail */}
      {!last && <span className="absolute bottom-0 left-[0.8125rem] top-7 w-px bg-border" aria-hidden="true" />}
      <span
        className={cn(
          "relative z-10 mt-5 flex h-[1.625rem] w-[1.625rem] items-center justify-center rounded-full border-2 bg-background",
          wave.state === "open" ? "border-success" : wave.state === "upcoming" ? "border-accent" : "border-border",
        )}
        aria-hidden="true"
      >
        <span className={cn("h-2.5 w-2.5 rounded-full", dotColor[wave.state], wave.state === "open" && "motion-safe:animate-pulse")} />
      </span>

      <article
        className={cn(
          "rounded-2xl border bg-card p-5 shadow-card transition-colors sm:p-6",
          highlight && "border-primary/40 ring-1 ring-primary/15",
          faded && "bg-card/70",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h4 className={cn("font-display text-lg font-bold", faded ? "text-foreground/60" : "text-foreground")}>{wave.wave}</h4>
            {highlight && <span className="text-xs font-medium text-primary">{wave.state === "open" ? "· sedang berjalan" : "· berikutnya"}</span>}
          </div>
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", pillStyle[wave.state])}>
            {waveStateLabel[wave.state]}
            {(wave.state === "open" || wave.state === "upcoming") && <span className="font-medium opacity-80">· {inDays(wave.days)}</span>}
          </span>
        </div>

        {wave.state === "open" && (
          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Periode pendaftaran berjalan" aria-valuenow={Math.round(wave.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-[width] duration-700" style={{ width: `${Math.max(4, wave.progress * 100)}%` }} />
            </div>
          </div>
        )}

        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          {stops.map((s, i) => (
            <div key={s.label} className={cn("rounded-xl px-3 py-2.5", i === 0 ? "bg-primary/[0.06]" : "bg-muted/60")}>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-foreground/55">{s.label}</dt>
              <dd className={cn("mt-0.5 text-sm font-semibold", faded ? "text-foreground/60" : "text-foreground")}>{s.value}</dd>
            </div>
          ))}
        </dl>
      </article>
    </li>
  );
}

function ProgramSchedule({ item }: { item: ProgramAdmission }) {
  const highlightId = item.current?.id ?? item.next?.id;
  const statusLine =
    item.state === "open" && item.current
      ? `${item.current.wave} ditutup ${formatDateDisplay(item.current.periodEnd)}`
      : item.state === "upcoming" && item.next
        ? `${item.next.wave} dibuka ${formatDateDisplay(item.next.periodStart)}`
        : item.state === "closed"
          ? "Pendaftaran program ini ditutup sementara oleh panitia."
          : item.state === "unscheduled"
            ? "Jadwal gelombang untuk program ini belum diumumkan."
            : "Semua gelombang program ini telah selesai.";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-2xl border bg-card/80 p-5 shadow-card backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={cn("h-2 w-2 rounded-full", dotColor[item.state])} aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground/60">{programStateLabel[item.state]}</span>
          </div>
          <h3 className="mt-1 font-display text-xl font-bold text-foreground">{item.title}</h3>
          <p className="mt-1 text-sm text-foreground/70">{statusLine}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {item.program?.quota && (
            <span className="inline-flex items-center gap-1.5 text-sm text-foreground/70">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" /> Kuota {item.program.quota} santri
            </span>
          )}
          {item.state === "open" && (
            <Button asChild className="h-11 gap-2">
              <Link to={`/registration/form?program=${encodeURIComponent(item.id)}`} state={FROM_REGISTRATION}>
                Daftar program ini <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {item.waves.length > 0 ? (
        <ol>
          {item.waves.map((w, i) => (
            <WaveNode key={w.id} wave={w} last={i === item.waves.length - 1} highlight={w.id === highlightId} />
          ))}
        </ol>
      ) : (
        <p className="rounded-2xl border border-dashed bg-card/60 p-8 text-center text-sm text-foreground/60">
          Panitia belum menerbitkan gelombang untuk program ini.
        </p>
      )}
    </div>
  );
}

// ─── Section ───────────────────────────────────────────
export function RegistrationSchedule() {
  const programs = useProgramAdmissions().filter((p) => !p.orphan);
  const summary = summarizeAdmissions(programs);
  const preferred = summary.closingSoonest?.id ?? summary.openingNext?.id ?? programs[0]?.id;
  const [tab, setTab] = useState<string | undefined>(preferred);

  // Data arrives from the server after the first render; pick the most relevant program then.
  useEffect(() => {
    if (!tab || !programs.some((p) => p.id === tab)) setTab(preferred);
  }, [preferred, programs, tab]);

  if (programs.length === 0) return null;

  const select = (id: string) => {
    setTab(id);
    document.getElementById("schedule-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="schedule" className="relative isolate scroll-mt-20 overflow-hidden bg-muted/40 py-20 lg:py-28" aria-labelledby="schedule-title">
      <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-primary/[0.05]" fadeAt="50% 0%" />
      <div className="mx-auto max-w-5xl px-4 lg:px-8">
        <SectionHeading
          id="schedule-title"
          eyebrow="Jadwal Pendaftaran"
          title="Gelombang pendaftaran per program"
          description="Setiap program memiliki jadwal gelombang tersendiri. Pilih program untuk melihat periode daftar, tes, dan pengumuman."
          className="mb-10 lg:mb-10"
        />

        <Reveal>
          <AdmissionNotice summary={summary} onSelect={select} />
        </Reveal>

        <Reveal>
          <Tabs value={tab} onValueChange={setTab} className="space-y-6">
            <div id="schedule-tabs" className="flex scroll-mt-24 justify-center">
              <TabsList className="flex h-auto max-w-full flex-wrap justify-center gap-1.5 rounded-xl border bg-card p-1.5 shadow-card">
                {programs.map((p) => (
                  <TabsTrigger
                    key={p.id}
                    value={p.id}
                    className="group min-h-10 gap-2 rounded-lg px-4 text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                  >
                    <span className={cn("h-2 w-2 rounded-full ring-2 ring-card group-data-[state=active]:ring-primary", dotColor[p.state])} aria-hidden="true" />
                    {p.title}
                    <span className="sr-only"> ({programStateLabel[p.state]})</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            {programs.map((p) => (
              <TabsContent
                key={p.id}
                value={p.id}
                className="mt-0 data-[state=active]:motion-safe:animate-in data-[state=active]:motion-safe:fade-in-0 data-[state=active]:motion-safe:slide-in-from-bottom-1 data-[state=active]:duration-300"
              >
                <ProgramSchedule item={p} />
              </TabsContent>
            ))}
          </Tabs>
        </Reveal>
      </div>
    </section>
  );
}
