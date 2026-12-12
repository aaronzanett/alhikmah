import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

/** YYYY-MM-DD for today + offset days (local time). Seed data is relative so the demo never looks stale. */
export function dayOffset(offset: number, from: Date = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + offset);
  return format(d, "yyyy-MM-dd");
}

/** ISO datetime for today + offset days at HH:mm local time. */
export function dateTimeOffset(offset: number, time: string, from: Date = new Date()): string {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(from);
  d.setDate(d.getDate() + offset);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export const today = () => dayOffset(0);

/** Local calendar day (YYYY-MM-DD) of an ISO timestamp. Slicing the ISO string gives the UTC day, which in WIB is
 *  the previous day until 07:00. */
export const localDay = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : format(d, "yyyy-MM-dd");
};

export function fmtDate(value: string | Date, pattern = "d MMM yyyy"): string {
  const d = typeof value === "string" ? new Date(value.length === 10 ? `${value}T00:00:00` : value) : value;
  return Number.isNaN(d.getTime()) ? String(value) : format(d, pattern, { locale: idLocale });
}

export function fmtDateTime(value: string): string {
  return fmtDate(value, "d MMM yyyy, HH:mm");
}

/** Deterministic pseudo-random generator so seed data is stable between reloads. */
export function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
