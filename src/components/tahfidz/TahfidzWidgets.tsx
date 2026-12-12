import { BookOpenCheck, RotateCcw, Target, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { JUZ_LIST } from "@/data/quran";
import { DataTable, MiniStat, Pill, ProgressBar, Section } from "@/components/kit";
import { gradeTone } from "@/components/tahfidz/gradeTone";
import { fmtDate } from "@/lib/dates";
import { ayatCount, type TahfidzLog, type TahfidzProgress } from "@/lib/pesantren";


/** 30-cell grid: completed juz, juz in progress, not started. */
export function JuzGrid({ completed, current, size = "md" }: { completed: number[]; current?: number; size?: "sm" | "md" }) {
  return (
    <div className={cn("grid grid-cols-10", size === "sm" ? "gap-0.5" : "gap-1")} aria-label="Peta hafalan 30 juz">
      {JUZ_LIST.map((j) => {
        const done = completed.includes(j);
        const isCurrent = current === j && !done;
        return (
          <div
            key={j}
            title={`Juz ${j}${done ? " — selesai" : isCurrent ? " — sedang dihafal" : ""}`}
            className={cn(
              "flex items-center justify-center rounded font-medium tabular-nums",
              size === "sm" ? "h-4 text-[8px]" : "h-7 text-[10px]",
              done && "bg-primary text-primary-foreground",
              isCurrent && "bg-amber-400/90 text-amber-950 ring-2 ring-amber-300",
              !done && !isCurrent && "bg-muted text-muted-foreground",
            )}
          >
            {j}
          </div>
        );
      })}
    </div>
  );
}

export function JuzLegend() {
  return (
    <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground">
      <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-primary" /> Selesai</span>
      <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-amber-400" /> Sedang dihafal</span>
      <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-muted border" /> Belum</span>
    </div>
  );
}

/** Read-only tahfidz summary used by the guardian and student portals. */
export function TahfidzSummary({ name, progress, currentJuz, halaqah, ustadz, logs }: {
  name: string;
  progress: TahfidzProgress;
  currentJuz: number;
  halaqah: string;
  ustadz: string;
  logs: TahfidzLog[];
}) {
  const tone = progress.percentOfTarget >= 75 ? "success" : progress.percentOfTarget >= 40 ? "primary" : "warning";
  return (
    <div className="space-y-5">
      <div className="bg-card border rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{halaqah} · {ustadz}</p>
            <h3 className="text-base font-bold text-foreground">{name}</h3>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-primary">{progress.completedJuz.length}<span className="text-sm text-muted-foreground font-medium"> / {progress.targetJuz} juz</span></p>
            <p className="text-[11px] text-muted-foreground">Target tahun ajaran ini</p>
          </div>
        </div>
        <ProgressBar value={progress.percentOfTarget} tone={tone} />
        <JuzGrid completed={progress.completedJuz} current={currentJuz} />
        <JuzLegend />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat icon={Target} label="Capaian target" value={`${progress.percentOfTarget}%`} tone={tone} />
        <MiniStat icon={TrendingUp} label="Ayat baru (14 hari)" value={progress.newAyat} tone="info" />
        <MiniStat icon={BookOpenCheck} label="Sesi murajaah" value={progress.murajaahSessions} tone="success" />
        <MiniStat icon={RotateCcw} label="Perlu diulang" value={progress.repeatCount} tone={progress.repeatCount > 1 ? "warning" : "muted"} />
      </div>

      <Section title="Riwayat Setoran & Murajaah" description="Dicatat oleh ustadz pembimbing halaqah">
        <DataTable
          rows={logs}
          unit="catatan"
          filter={{
            search: (l) => l.surah,
            searchPlaceholder: "Cari surah...",
            filters: [
              { key: "type", label: "Jenis", get: (l) => l.type },
              { key: "juz", label: "Juz", get: (l) => String(l.juz) },
              { key: "grade", label: "Nilai", get: (l) => l.grade },
            ],
            dateRange: { get: (l) => l.date },
          }}
          rowKey={(l) => l.id}
          columns={[
            { header: "Tanggal", cell: (l) => <span className="text-xs whitespace-nowrap">{fmtDate(l.date, "EEE, d MMM")}</span> },
            { header: "Jenis", cell: (l) => <Pill tone={l.type === "Setoran" ? "primary" : "info"}>{l.type}</Pill> },
            { header: "Hafalan", cell: (l) => <span className="text-xs">Juz {l.juz} · {l.surah} {l.fromAyah}–{l.toAyah} <span className="text-muted-foreground">({ayatCount(l)} ayat)</span></span> },
            { header: "Nilai", cell: (l) => <Pill tone={gradeTone[l.grade]}>{l.grade}</Pill> },
          ]}
        />
      </Section>
    </div>
  );
}
