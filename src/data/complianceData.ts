import { createStore } from "@/lib/store";
import { dateTimeOffset, dayOffset } from "@/lib/dates";
import type { DataSubjectRight } from "@/lib/pdp";

// ───────────── Alumni ─────────────

export interface Alumnus {
  id: string;
  nis: string;
  name: string;
  gender: "L" | "P";
  branch: string;
  entryYear: string;
  graduationYear: string;
  activity: "Kuliah" | "Bekerja" | "Wirausaha" | "Mengabdi" | "Lainnya";
  institution: string;
  city: string;
  /** Contact is only shown in the directory when the alumnus consented (UU PDP). */
  directoryConsent: boolean;
  phone: string;
}

const alumni: Alumnus[] = [
  { id: "ALM-1", nis: "2022007", name: "Ibrahim Malik", gender: "L", branch: "Pusat", entryYear: "2022", graduationYear: "2024", activity: "Kuliah", institution: "UIN Sunan Gunung Djati", city: "Bandung", directoryConsent: true, phone: "081377778888" },
  { id: "ALM-2", nis: "2023013", name: "Ruqayyah Hasan", gender: "P", branch: "Pusat", entryYear: "2022", graduationYear: "2024", activity: "Kuliah", institution: "Universitas Al-Azhar Kairo", city: "Kairo", directoryConsent: true, phone: "081366665555" },
  { id: "ALM-3", nis: "2019004", name: "Abdul Karim", gender: "L", branch: "Pusat", entryYear: "2018", graduationYear: "2021", activity: "Mengabdi", institution: "Pesantren Al-Hikmah", city: "Bandung", directoryConsent: true, phone: "081322221111" },
  { id: "ALM-4", nis: "2018011", name: "Nurul Aini", gender: "P", branch: "Cabang 1", entryYear: "2017", graduationYear: "2020", activity: "Bekerja", institution: "Bank Syariah Indonesia", city: "Jakarta", directoryConsent: false, phone: "081399990000" },
  { id: "ALM-5", nis: "2017020", name: "Fahmi Hidayat", gender: "L", branch: "Cabang 2", entryYear: "2016", graduationYear: "2019", activity: "Wirausaha", institution: "Toko Kitab Al-Fahmi", city: "Tasikmalaya", directoryConsent: true, phone: "081344445555" },
];

// ───────────── UU PDP ─────────────

export interface DataSubjectRequest {
  id: string;
  receivedAt: string;
  requester: string;
  relation: "Wali" | "Santri" | "Alumni" | "Pegawai";
  subject: string; // whose data
  branch: string;
  right: DataSubjectRight;
  detail: string;
  status: "Baru" | "Diverifikasi" | "Diproses" | "Selesai" | "Ditolak";
  handler?: string;
  resolution?: string;
  closedAt?: string;
}

export interface ConsentRecord {
  id: string;
  subject: string;
  nis: string;
  branch: string;
  givenBy: string;
  purpose: "Pemrosesan data akademik & asrama" | "Publikasi foto/kegiatan" | "Direktori alumni" | "Notifikasi WhatsApp";
  granted: boolean;
  at: string;
  channel: "Formulir PSB" | "Portal Wali" | "Kertas bertanda tangan";
}

export interface RetentionPolicy {
  id: string;
  category: string;
  examples: string;
  retention: string;
  basis: string;
  action: "Hapus" | "Anonimkan" | "Arsip";
}

export interface BreachIncident {
  id: string;
  detectedAt: string;
  title: string;
  affected: number;
  dataTypes: string;
  severity: "Rendah" | "Sedang" | "Tinggi";
  status: "Investigasi" | "Diberitahukan" | "Ditutup";
  notifiedAt?: string;
}

export interface ProcessingActivity {
  id: string;
  activity: string;
  dataCategories: string;
  subjects: string;
  purpose: string;
  legalBasis: string;
  processors: string;
  specific: boolean; // contains specific (sensitive) data per Pasal 4(2)
}

const requests: DataSubjectRequest[] = [
  { id: "DSR-1", receivedAt: dateTimeOffset(-1, "10:00"), requester: "H. Muhammad Ridwan", relation: "Wali", subject: "Muhammad Azzam Ridwan", branch: "Pusat",
    right: "akses", detail: "Meminta salinan seluruh data pribadi anak", status: "Diproses", handler: "Ahmad Fauzan" },
  { id: "DSR-2", receivedAt: dateTimeOffset(-2, "14:00"), requester: "Nurul Aini", relation: "Alumni", subject: "Nurul Aini", branch: "Cabang 1",
    right: "hapus", detail: "Hapus nomor telepon dari direktori alumni", status: "Selesai", handler: "Budi Santoso", resolution: "Nomor dihapus & persetujuan direktori dicabut", closedAt: dateTimeOffset(-1, "09:00") },
  { id: "DSR-3", receivedAt: dateTimeOffset(-3, "08:30"), requester: "Hasan Abdullah", relation: "Wali", subject: "Ahmad Fauzi", branch: "Pusat",
    right: "koreksi", detail: "Perbaikan alamat & nomor telepon wali", status: "Baru" },
];

const consents: ConsentRecord[] = [
  { id: "CNS-1", subject: "Muhammad Azzam Ridwan", nis: "2024031", branch: "Pusat", givenBy: "H. Muhammad Ridwan (Ayah)", purpose: "Pemrosesan data akademik & asrama", granted: true, at: dayOffset(-420), channel: "Formulir PSB" },
  { id: "CNS-2", subject: "Muhammad Azzam Ridwan", nis: "2024031", branch: "Pusat", givenBy: "H. Muhammad Ridwan (Ayah)", purpose: "Publikasi foto/kegiatan", granted: false, at: dayOffset(-420), channel: "Formulir PSB" },
  { id: "CNS-3", subject: "Muhammad Azzam Ridwan", nis: "2024031", branch: "Pusat", givenBy: "H. Muhammad Ridwan (Ayah)", purpose: "Notifikasi WhatsApp", granted: true, at: dayOffset(-30), channel: "Portal Wali" },
  { id: "CNS-4", subject: "Ahmad Fauzi", nis: "2024001", branch: "Pusat", givenBy: "Hasan Abdullah (Ayah)", purpose: "Publikasi foto/kegiatan", granted: true, at: dayOffset(-400), channel: "Formulir PSB" },
  { id: "CNS-5", subject: "Nurul Aini", nis: "2018011", branch: "Cabang 1", givenBy: "Nurul Aini", purpose: "Direktori alumni", granted: false, at: dayOffset(-1), channel: "Portal Wali" },
];

const retention: RetentionPolicy[] = [
  { id: "RT-1", category: "Data PSB tidak diterima", examples: "Formulir, KK, akta calon santri", retention: "6 bulan setelah pengumuman", basis: "Tujuan pemrosesan selesai", action: "Hapus" },
  { id: "RT-2", category: "Data akademik santri", examples: "Nilai, rapor, absensi", retention: "Selama aktif + 5 tahun", basis: "Kewajiban hukum (arsip pendidikan)", action: "Arsip" },
  { id: "RT-3", category: "Data kesehatan (klinik)", examples: "Keluhan, diagnosa, obat", retention: "Selama aktif + 2 tahun", basis: "Kepentingan vital; data spesifik", action: "Hapus" },
  { id: "RT-4", category: "Transaksi keuangan", examples: "Tagihan, pembayaran, tabungan", retention: "10 tahun", basis: "Kewajiban hukum (perpajakan & akuntansi)", action: "Arsip" },
  { id: "RT-5", category: "Buku tamu & CCTV", examples: "Identitas pengunjung", retention: "90 hari", basis: "Kepentingan sah (keamanan)", action: "Hapus" },
  { id: "RT-6", category: "Log audit", examples: "Perubahan nilai & keuangan", retention: "5 tahun", basis: "Akuntabilitas", action: "Arsip" },
];

const incidents: BreachIncident[] = [
  { id: "INS-1", detectedAt: dateTimeOffset(-40, "11:00"), title: "File Excel data santri terkirim ke grup WA yang salah", affected: 28, dataTypes: "Nama, NIS, kelas", severity: "Sedang", status: "Ditutup", notifiedAt: dateTimeOffset(-39, "15:00") },
];

const ropa: ProcessingActivity[] = [
  { id: "ROPA-1", activity: "Penerimaan santri baru (PSB)", dataCategories: "Identitas, KK, akta, foto, rapor", subjects: "Calon santri & orang tua", purpose: "Seleksi & pendaftaran", legalBasis: "Persetujuan (Pasal 20 a) & perjanjian", processors: "-", specific: false },
  { id: "ROPA-2", activity: "Layanan klinik", dataCategories: "Data kesehatan", subjects: "Santri", purpose: "Penanganan kesehatan", legalBasis: "Kepentingan vital (Pasal 20 d)", processors: "-", specific: true },
  { id: "ROPA-3", activity: "Pembayaran online", dataCategories: "Nama wali, nominal, metode bayar", subjects: "Wali santri", purpose: "Penagihan & pembayaran", legalBasis: "Perjanjian (Pasal 20 b)", processors: "Payment gateway", specific: true },
  { id: "ROPA-4", activity: "Notifikasi wali", dataCategories: "Nama, nomor WA, email", subjects: "Wali santri", purpose: "Komunikasi pondok", legalBasis: "Persetujuan (Pasal 20 a)", processors: "Penyedia WhatsApp API, email", specific: false },
];

export const alumniStore = createStore<Alumnus[]>("alumni", alumni);
export const dsrStore = createStore<DataSubjectRequest[]>("pdp_requests", requests);
export const consentStore = createStore<ConsentRecord[]>("pdp_consents", consents);
export const retentionStore = createStore<RetentionPolicy[]>("pdp_retention", retention);
export const incidentStore = createStore<BreachIncident[]>("pdp_incidents", incidents);
export const ropaStore = createStore<ProcessingActivity[]>("pdp_ropa", ropa);

// ───────────── Backups ─────────────

/** Read by the API's backup scheduler (server/backup-schedule.ts). */
export interface BackupConfig {
  enabled: boolean;
  time: string; // HH:mm WIB
  retentionDays: number;
  encrypt: boolean;
}

export interface BackupRun {
  id: string;
  at: string;
  kind: "Otomatis" | "Manual";
  sizeKb: number;
  status: "Berhasil" | "Gagal";
  location: string;
  note?: string;
}

export const backupConfigStore = createStore<BackupConfig>("backup_config", {
  enabled: true, time: "02:00", retentionDays: 30, encrypt: true,
});

/** Written only by the server (manual and automatic backups); starts empty. */
export const backupRunStore = createStore<BackupRun[]>("backup_runs", []);
