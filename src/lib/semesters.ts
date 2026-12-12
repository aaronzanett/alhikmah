/**
 * Semesters are named by academic year: "Ganjil 2025/2026" (July–December 2025) and "Genap 2025/2026"
 * (January–June 2026). Older rows used "Ganjil 2025" / "Genap 2025" for the year that starts in 2025.
 */
const RE = /^(Ganjil|Genap)\s+(\d{4})(?:\s*\/\s*(\d{4}))?$/i;

/** "Ganjil 2024" → "Ganjil 2024/2025"; already-normalized and unknown labels are returned unchanged. */
export function normalizeSemester(label: string): string {
  const m = RE.exec(label.trim());
  if (!m) return label;
  const term = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  const start = Number(m[2]);
  return `${term} ${start}/${start + 1}`;
}

/** The semester running on a date. */
export function currentSemester(now = new Date()): string {
  const y = now.getFullYear();
  return now.getMonth() >= 6 ? `Ganjil ${y}/${y + 1}` : `Genap ${y - 1}/${y}`;
}

const key = (label: string) => {
  const m = RE.exec(label);
  return m ? Number(m[2]) * 2 + (m[1].toLowerCase() === "genap" ? 1 : 0) : Number.MAX_SAFE_INTEGER;
};

/**
 * Every semester from the oldest one in the data up to the current one (and the next, so grades can be prepared),
 * oldest first. Labels found in the data that don't follow the pattern are kept at the end.
 */
export function semesterOptions(existing: string[], now = new Date()): string[] {
  const labels = new Set(existing.filter(Boolean).map(normalizeSemester));
  const current = currentSemester(now);
  const known = [...labels, current].filter((l) => RE.test(l));
  const from = Math.min(...known.map(key));
  const to = key(current) + 1;
  const out: string[] = [];
  for (let k = from; k <= to; k++) {
    const start = Math.floor(k / 2);
    out.push(`${k % 2 ? "Genap" : "Ganjil"} ${start}/${start + 1}`);
  }
  for (const l of labels) if (!out.includes(l)) out.push(l);
  return out;
}
