/**
 * Helpers for UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP): data-subject rights and deadlines.
 * Staff screens show personal data in full (rev. 7); access is controlled by role permissions and the audit log.
 */

/** Data-subject rights under UU PDP (Pasal 5–13) and the response deadline the controller must meet. */
export const DATA_SUBJECT_RIGHTS = [
  { key: "akses", label: "Akses & salinan data", article: "Pasal 7" },
  { key: "koreksi", label: "Pembetulan / koreksi data", article: "Pasal 6" },
  { key: "hapus", label: "Penghapusan / pemusnahan data", article: "Pasal 8" },
  { key: "tarik", label: "Penarikan persetujuan", article: "Pasal 9" },
  { key: "keberatan", label: "Keberatan atas pemrosesan otomatis", article: "Pasal 10" },
  { key: "tunda", label: "Penundaan / pembatasan pemrosesan", article: "Pasal 11" },
  { key: "portabilitas", label: "Portabilitas data", article: "Pasal 13" },
] as const;

export type DataSubjectRight = (typeof DATA_SUBJECT_RIGHTS)[number]["key"];

/** Controllers must respond to most data-subject requests within 3 × 24 hours. */
export const DSR_SLA_HOURS = 72;
/** Breach notification to subjects & the authority within 3 × 24 hours (Pasal 46). */
export const BREACH_NOTICE_HOURS = 72;

export function hoursRemaining(fromIso: string, slaHours: number, now: Date): number {
  const deadline = new Date(fromIso).getTime() + slaHours * 3600_000;
  return Math.round((deadline - now.getTime()) / 3600_000);
}
