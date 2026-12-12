/**
 * Admission (PSB → santri) settings, shared by the server (which creates the accounts) and Admin › Pendaftar
 * (where the committee edits them). No React or browser imports here.
 */

export interface AdmissionSettings {
  /** The PSB status that means "accepted". Moving a registrant to it opens the "Terima santri" dialog. */
  acceptedStatus: string;
  /** NIS = prefix + running number. "year" uses the intake year (e.g. 2026), "custom" uses `customPrefix`. */
  nisPrefix: "year" | "custom";
  customPrefix: string;
  /** Digits of the running number (2026 + 0001 → 20260001). */
  nisDigits: number;
  /** What the guardian signs in with. Falls back to a generated "w<NIS>" name if that one is already taken. */
  guardianLogin: "phone" | "email";
  /** Length of the temporary passwords. They must be changed at first sign-in. */
  passwordLength: number;
  /** Bank issuer code for every santri's permanent virtual account (bca, bni, bri, mandiri, bsi, permata). */
  vaBank: string;
  /** Address shown in the message, e.g. https://alhikmah.sch.id/login. Empty = this site's own /login. */
  portalUrl: string;
  /** WhatsApp message sent to the guardian. Placeholders are listed in TEMPLATE_FIELDS. */
  waTemplate: string;
}

export const TEMPLATE_FIELDS: { key: string; label: string }[] = [
  { key: "wali", label: "Nama wali" },
  { key: "santri", label: "Nama santri" },
  { key: "pesantren", label: "Nama pesantren" },
  { key: "program", label: "Program" },
  { key: "kelas", label: "Kelas" },
  { key: "asrama", label: "Kamar asrama" },
  { key: "nis", label: "NIS (akun santri)" },
  { key: "sandi_santri", label: "Kata sandi santri" },
  { key: "akun_wali", label: "Akun wali" },
  { key: "sandi_wali", label: "Kata sandi wali" },
  { key: "portal", label: "Alamat portal" },
  { key: "bank", label: "Bank VA" },
  { key: "va", label: "Nomor VA" },
];

export const DEFAULT_WA_TEMPLATE = `Assalamu'alaikum {wali}.

Alhamdulillah, ananda *{santri}* diterima di {pesantren}, program {program}, kelas {kelas}, kamar {asrama}.

*Akun portal wali*
Pengguna: {akun_wali}
Kata sandi: {sandi_wali}

*Akun santri*
NIS: {nis}
Kata sandi: {sandi_santri}

Masuk di {portal}. Demi keamanan, kata sandi ini wajib diganti saat pertama kali masuk.

*Pembayaran* (SPP, tagihan dan tabungan) cukup transfer ke Virtual Account {bank}:
{va}
a.n. {santri}

Wassalamu'alaikum warahmatullahi wabarakatuh.`;

export const DEFAULT_ADMISSION_SETTINGS: AdmissionSettings = {
  acceptedStatus: "Lulus Seleksi",
  nisPrefix: "year",
  customPrefix: "",
  nisDigits: 4,
  guardianLogin: "phone",
  passwordLength: 10,
  vaBank: "bsi",
  portalUrl: "",
  waTemplate: DEFAULT_WA_TEMPLATE,
};

export function withAdmissionDefaults(v: Partial<AdmissionSettings> | null | undefined): AdmissionSettings {
  const s = { ...DEFAULT_ADMISSION_SETTINGS, ...(v ?? {}) };
  return {
    ...s,
    nisDigits: Math.min(6, Math.max(3, Math.round(Number(s.nisDigits) || 4))),
    passwordLength: Math.min(24, Math.max(8, Math.round(Number(s.passwordLength) || 10))),
    waTemplate: s.waTemplate?.trim() ? s.waTemplate : DEFAULT_WA_TEMPLATE,
  };
}

export function fillTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => (key in values ? values[key] : m));
}

/** Indonesian mobile numbers in the form WhatsApp expects: 0812… / +62812… → 62812… */
export function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("62")) return d;
  if (d.startsWith("0")) return `62${d.slice(1)}`;
  if (d.startsWith("8")) return `62${d}`;
  return d;
}

/** Shown in place of a password once the message has been sent, so passwords never stay in the database. */
export const REDACTED = "•••••••• (sudah dikirim)";
