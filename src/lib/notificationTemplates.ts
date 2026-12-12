/*
 * Automatic guardian notifications: trigger keys, default templates and rendering. Shared by the admin page
 * (Komunikasi › Notifikasi) and the server, which renders and stores each notice (server/notify.ts).
 */

export type Channel = "whatsapp" | "email" | "push";
export const CHANNEL_LABEL: Record<Channel, string> = { whatsapp: "WhatsApp", email: "Email", push: "Push" };

export type TriggerKey =
  | "bill_created" | "bill_due_soon" | "bill_overdue" | "payment_success"
  | "absence_alpha" | "violation_recorded" | "warning_letter" | "leave_decision" | "leave_late"
  | "clinic_visit" | "tahfidz_weekly";

export interface NotificationTemplate {
  key: TriggerKey;
  name: string;
  category: "Tagihan" | "Kehadiran" | "Kedisiplinan" | "Perizinan" | "Kesehatan" | "Akademik";
  channels: Record<Channel, boolean>;
  enabled: boolean;
  body: string;
}

const all = (wa: boolean, email: boolean, push: boolean) => ({ whatsapp: wa, email, push });

export const DEFAULT_TEMPLATES: NotificationTemplate[] = [
  { key: "bill_created", name: "Tagihan baru terbit", category: "Tagihan", channels: all(true, true, true), enabled: true,
    body: "Assalamu'alaikum {wali}. Tagihan {kategori} {periode} untuk {santri} sebesar {nominal} telah terbit. Jatuh tempo {jatuh_tempo}." },
  { key: "bill_due_soon", name: "Pengingat H-3 jatuh tempo", category: "Tagihan", channels: all(true, false, true), enabled: true,
    body: "Pengingat: tagihan {kategori} {santri} sebesar {nominal} jatuh tempo pada {jatuh_tempo}." },
  { key: "bill_overdue", name: "Tagihan terlambat", category: "Tagihan", channels: all(true, true, true), enabled: true,
    body: "Tagihan {kategori} {santri} sebesar {nominal} telah melewati jatuh tempo. Mohon segera diselesaikan." },
  { key: "payment_success", name: "Pembayaran berhasil", category: "Tagihan", channels: all(true, true, true), enabled: true,
    body: "Jazakumullah khairan. Pembayaran {kategori} {santri} sebesar {nominal} telah kami terima (Order {order_id})." },
  { key: "absence_alpha", name: "Santri tidak hadir (Alpha)", category: "Kehadiran", channels: all(true, false, true), enabled: true,
    body: "{santri} tercatat tidak hadir tanpa keterangan pada {kegiatan} hari {tanggal}." },
  { key: "violation_recorded", name: "Pelanggaran dicatat", category: "Kedisiplinan", channels: all(false, false, true), enabled: true,
    body: "{santri} tercatat melakukan pelanggaran: {pelanggaran} ({poin} poin). Total poin: {total_poin}." },
  { key: "warning_letter", name: "Surat peringatan terbit", category: "Kedisiplinan", channels: all(true, true, true), enabled: true,
    body: "Dengan hormat, {santri} menerima {level} karena akumulasi {total_poin} poin pelanggaran. Mohon hadir untuk pembinaan." },
  { key: "leave_decision", name: "Keputusan izin", category: "Perizinan", channels: all(true, false, true), enabled: true,
    body: "Permohonan izin {jenis} untuk {santri} telah {status} oleh {musyrif}." },
  { key: "leave_late", name: "Santri terlambat kembali", category: "Perizinan", channels: all(true, false, true), enabled: true,
    body: "{santri} belum kembali ke pondok. Seharusnya kembali {batas_kembali}. Mohon konfirmasi kepada musyrif." },
  { key: "clinic_visit", name: "Kunjungan klinik", category: "Kesehatan", channels: all(true, false, true), enabled: true,
    body: "{santri} diperiksa di klinik pondok: {diagnosa}. Tindakan: {tindakan}." },
  { key: "tahfidz_weekly", name: "Laporan tahfidz mingguan", category: "Akademik", channels: all(false, true, true), enabled: false,
    body: "Rekap tahfidz {santri} pekan ini: {setoran} setoran, {ayat} ayat baru, progres {persen}% dari target." },
];

/** Which permission may send each trigger: the one that manages the record the notice is about. */
export const TRIGGER_PERMISSION: Record<TriggerKey, string> = {
  bill_created: "bills.manage", bill_due_soon: "bills.manage", bill_overdue: "bills.manage", payment_success: "payments.manage",
  absence_alpha: "attendance.manage", violation_recorded: "discipline.manage", warning_letter: "discipline.manage",
  leave_decision: "leave.manage", leave_late: "leave.manage", clinic_visit: "clinic.manage", tahfidz_weekly: "tahfidz.manage",
};

export const TRIGGER_KEYS = Object.keys(TRIGGER_PERMISSION) as TriggerKey[];

/** Fills {placeholders}; unknown ones are left as typed so a template mistake is visible. */
export function renderTemplate(body: string, values: Record<string, string>) {
  return body.replace(/\{(\w+)\}/g, (m, key: string) => (key in values ? values[key] : m));
}
