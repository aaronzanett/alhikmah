import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatDateDisplay, registrationScheduleStore, type JadwalItem } from "@/data/registrationData";
import { programStore, type ProgramItem } from "@/data/programsData";

/**
 * Admissions (PSB) status, worked out from two sources the committee edits:
 * - each program's admission setting (Admin › Info Pendaftaran › Program & Jadwal), and
 * - the dates of that program's waves.
 * Public pages read everything from here, so they always agree with the admin panel.
 */

export type AdmissionState = "open" | "upcoming" | "closed";

/** Where a wave stands today. "closed" = closed by the committee (wave or whole program). */
export type WaveState = "open" | "upcoming" | "ended" | "closed";

/** Where a program stands today. */
export type ProgramState = "open" | "upcoming" | "ended" | "closed" | "unscheduled";

export interface WaveView extends JadwalItem {
  state: WaveState;
  /** Whole days until the period closes (open waves) or opens (upcoming waves). */
  days: number;
  /** 0–1: how much of the registration period has passed. */
  progress: number;
}

export interface ProgramAdmission {
  /** Program id, or `name:<title>` for waves whose program no longer exists in Admin › Program. */
  id: string;
  title: string;
  program?: ProgramItem;
  /** True for waves that point at a program title that no longer exists. */
  orphan: boolean;
  state: ProgramState;
  waves: WaveView[];
  /** The open wave that closes first. */
  current?: WaveView;
  /** The next wave to open. */
  next?: WaveView;
}

const DAY = 86_400_000;
const toTime = (iso: string) => new Date(`${iso}T00:00:00`).getTime();
export const daysBetween = (fromIso: string, toIso: string) => Math.round((toTime(toIso) - toTime(fromIso)) / DAY);
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Program id a wave belongs to (older rows only store the title). */
export function waveProgramId(w: JadwalItem, programs: ProgramItem[]) {
  if (w.programId) return w.programId;
  return programs.find((p) => p.title === w.program)?.id ?? `name:${w.program}`;
}

export function waveState(w: JadwalItem, today: string, programClosed = false): WaveState {
  if (programClosed || w.status === "Tertutup") return "closed";
  if (!w.periodStart || !w.periodEnd) return "upcoming";
  if (today < w.periodStart) return "upcoming";
  if (today > w.periodEnd) return "ended";
  return "open";
}

function viewWave(w: JadwalItem, today: string, programClosed: boolean): WaveView {
  const state = waveState(w, today, programClosed);
  const total = w.periodStart && w.periodEnd ? Math.max(1, daysBetween(w.periodStart, w.periodEnd)) : 1;
  const elapsed = w.periodStart ? daysBetween(w.periodStart, today) : 0;
  return {
    ...w,
    state,
    days: state === "open" ? daysBetween(today, w.periodEnd) : state === "upcoming" && w.periodStart ? daysBetween(today, w.periodStart) : 0,
    progress: state === "ended" ? 1 : state === "open" ? Math.min(1, Math.max(0, elapsed / total)) : 0,
  };
}

/**
 * Every program that takes registrations (admission "open" or "closed"), in the order of
 * Admin › Program, each with its waves and current state. Waves of a program that was renamed
 * or deleted are kept as an "orphan" group so the committee can relink them.
 */
export function getProgramAdmissions(programs: ProgramItem[], schedule: JadwalItem[], today = todayIso()): ProgramAdmission[] {
  const psb = programs.filter((p) => p.admission !== "none" && p.status !== "Nonaktif").sort((a, b) => a.order - b.order);
  const groups = new Map<string, JadwalItem[]>();
  for (const w of schedule) {
    const id = waveProgramId(w, programs);
    groups.set(id, [...(groups.get(id) ?? []), w]);
  }

  const build = (id: string, title: string, program: ProgramItem | undefined, waves: JadwalItem[]): ProgramAdmission => {
    const closed = program?.admission === "closed";
    const views = waves
      .map((w) => viewWave(w, today, closed))
      .sort((a, b) => (a.periodStart || "9999").localeCompare(b.periodStart || "9999"));
    const current = views.filter((w) => w.state === "open").sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))[0];
    const next = views.find((w) => w.state === "upcoming" && w.periodStart);
    const state: ProgramState = closed
      ? "closed"
      : current ? "open"
        : next ? "upcoming"
          : views.length === 0 ? "unscheduled"
            : views.every((w) => w.state === "closed") ? "closed" : "ended";
    return { id, title, program, orphan: !program, state, waves: views, current, next };
  };

  const list = psb.map((p) => build(p.id, p.title, p, groups.get(p.id) ?? []));
  for (const [id, waves] of groups) {
    if (!id.startsWith("name:")) continue;
    list.push(build(id, waves[0].program || "Tanpa nama", undefined, waves));
  }
  return list;
}

export function useProgramAdmissions(today = todayIso()) {
  const programs = useStore(programStore);
  const schedule = useStore(registrationScheduleStore);
  return useMemo(() => getProgramAdmissions(programs, schedule, today), [programs, schedule, today]);
}

/** What the public notice says: what is open now, what closes first, and what opens next. */
export interface AdmissionSummary {
  kind: "open" | "upcoming" | "closed";
  open: ProgramAdmission[];
  upcoming: ProgramAdmission[];
  /** Open program whose current wave closes first. */
  closingSoonest?: ProgramAdmission;
  /** Program whose next wave opens first (may also be one that is open now). */
  openingNext?: ProgramAdmission;
  closed: ProgramAdmission[];
}

export function summarizeAdmissions(list: ProgramAdmission[]): AdmissionSummary {
  const real = list.filter((p) => !p.orphan);
  const open = real.filter((p) => p.state === "open").sort((a, b) => a.current!.periodEnd.localeCompare(b.current!.periodEnd));
  const upcoming = real.filter((p) => p.next).sort((a, b) => a.next!.periodStart.localeCompare(b.next!.periodStart));
  const notOpen = real.filter((p) => p.state !== "open");
  return {
    kind: open.length ? "open" : upcoming.length ? "upcoming" : "closed",
    open,
    upcoming,
    closingSoonest: open[0],
    openingNext: upcoming.find((p) => p.state !== "open") ?? upcoming[0],
    closed: notOpen.filter((p) => !p.next),
  };
}

export interface AdmissionWindow {
  state: AdmissionState;
  /** The wave to highlight (open, next upcoming, or the most recent one). */
  wave?: JadwalItem;
  /** Academic year the highlighted wave admits for, e.g. "2026/2027". */
  academicYear: string;
  programs: string[];
}

/**
 * Academic year a wave admits for. Intake is in July: waves that open from July onwards
 * admit for the following year's intake.
 */
export function academicYearFor(dateIso: string) {
  const y = Number(dateIso.slice(0, 4));
  const start = Number(dateIso.slice(5, 7)) >= 7 ? y + 1 : y;
  return `${start}/${start + 1}`;
}

/**
 * The single wave the homepage and hero highlight, across all programs: the open wave that
 * closes first, else the next to open, else the most recent one.
 */
export function getAdmissionWindow(
  today = todayIso(),
  scheduleData: JadwalItem[] = registrationScheduleStore.get(),
  programs: ProgramItem[] = programStore.get(),
): AdmissionWindow {
  const list = getProgramAdmissions(programs, scheduleData, today).filter((p) => !p.orphan);
  const titles = list.map((p) => p.title);
  const s = summarizeAdmissions(list);
  if (s.closingSoonest?.current) {
    return { state: "open", wave: s.closingSoonest.current, academicYear: academicYearFor(s.closingSoonest.current.periodStart), programs: titles };
  }
  if (s.openingNext?.next) {
    return { state: "upcoming", wave: s.openingNext.next, academicYear: academicYearFor(s.openingNext.next.periodStart), programs: titles };
  }
  const last = list.flatMap((p) => p.waves).filter((w) => w.periodEnd).sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))[0];
  const year = Number(today.slice(0, 4));
  return { state: "closed", wave: last, academicYear: last ? academicYearFor(`${year}-07-01`) : `${year + 1}/${year + 2}`, programs: titles };
}

/** Same as getAdmissionWindow, but re-renders when the schedule or programs change. */
export function useAdmissionWindow(today = todayIso()): AdmissionWindow {
  const schedule = useStore(registrationScheduleStore);
  const programs = useStore(programStore);
  return useMemo(() => getAdmissionWindow(today, schedule, programs), [today, schedule, programs]);
}

/** "12 hari lagi", "besok", "hari ini" */
export function inDays(days: number) {
  if (days <= 0) return "hari ini";
  if (days === 1) return "besok";
  return `${days} hari lagi`;
}

export const programStateLabel: Record<ProgramState, string> = {
  open: "Dibuka",
  upcoming: "Segera dibuka",
  ended: "Gelombang selesai",
  closed: "Ditutup",
  unscheduled: "Jadwal belum diumumkan",
};

/** Link state for the registration form, so its back button returns to the registration page. */
export const FROM_REGISTRATION = { from: "registration" } as const;

export type NoticeTone = "open" | "soon" | "closed";

/**
 * What the public site says about registering for one program, worked out from the live schedule.
 * `canRegister` is the only thing that decides whether a "Daftar" button is shown, so a button never leads to a
 * form that is closed. Programs without their own admission (co-curricular) follow the overall PSB window.
 */
export interface ProgramNotice {
  tone: NoticeTone;
  /** Full sentence, for the program dialog. */
  text: string;
  /** A few words, for the program card. */
  short: string;
  canRegister: boolean;
}

export function programNotice(a: ProgramAdmission | undefined, w: AdmissionWindow): ProgramNotice {
  if (!a) {
    if (w.state === "open" && w.wave) {
      return { tone: "open", canRegister: true, short: "Ikut lewat PSB", text: `Diikuti setelah diterima sebagai santri baru · ${w.wave.wave} ditutup ${formatDateDisplay(w.wave.periodEnd)}` };
    }
    if (w.state === "upcoming" && w.wave) {
      return { tone: "soon", canRegister: false, short: `PSB dibuka ${formatDateDisplay(w.wave.periodStart)}`, text: `Diikuti setelah diterima sebagai santri baru · pendaftaran dibuka mulai ${formatDateDisplay(w.wave.periodStart)}` };
    }
    return { tone: "closed", canRegister: false, short: "PSB belum dibuka", text: "Diikuti setelah diterima sebagai santri baru · jadwal pendaftaran berikutnya segera diumumkan" };
  }
  if (a.state === "open" && a.current) {
    return { tone: "open", canRegister: true, short: `Dibuka · tutup ${formatDateDisplay(a.current.periodEnd)}`, text: `Pendaftaran dibuka · ${a.current.wave} ditutup ${formatDateDisplay(a.current.periodEnd)} (${inDays(a.current.days)})` };
  }
  if (a.state === "upcoming" && a.next) {
    return { tone: "soon", canRegister: false, short: `Dibuka ${formatDateDisplay(a.next.periodStart)}`, text: `Pendaftaran belum dibuka · mulai ${formatDateDisplay(a.next.periodStart)} (${inDays(a.next.days)})` };
  }
  if (a.state === "closed") return { tone: "closed", canRegister: false, short: "Pendaftaran ditutup", text: "Pendaftaran program ini sedang ditutup" };
  if (a.state === "unscheduled") return { tone: "soon", canRegister: false, short: "Jadwal segera diumumkan", text: "Pendaftaran belum dibuka · jadwal segera diumumkan" };
  return { tone: "closed", canRegister: false, short: "Gelombang selesai", text: "Gelombang pendaftaran tahun ini telah selesai" };
}
