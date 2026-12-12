import { createStore } from "@/lib/store";
import { DEFAULT_ADMISSION_SETTINGS, type AdmissionSettings } from "@/lib/admissionSettings";
import type { EducationTier } from "@/lib/educationTiers";
import { DEFAULT_TIERS } from "@/lib/educationTiers";

/** Admin › Pendaftar › Pengaturan penerimaan. */
export const admissionSettingsStore = createStore<AdmissionSettings>("admission_settings", DEFAULT_ADMISSION_SETTINGS);

/** Message to a guardian, written by the server on acceptance (server/admissions.ts). */
export interface OutboxMessage {
  id: string;
  createdAt: string;
  /** WhatsApp number, 62… */
  to: string;
  recipient: string;
  student: string;
  nis: string;
  registrationId: string;
  purpose: string;
  channel: string;
  status: "Menunggu" | "Terkirim" | "Gagal" | "Diganti";
  body: string;
  error?: string;
  sentAt?: string;
  sentBy?: string;
}
export const outboxStore = createStore<OutboxMessage[]>("wa_outbox", []);

/** A santri's permanent virtual account. */
export interface VirtualAccount {
  id: string;
  nis: string;
  student: string;
  bank: string;
  bankName: string;
  vaNumber: string;
  provider: string;
  /** Money received but not yet enough for the next whole bill. */
  credit: number;
  status: string;
  createdAt: string;
  lastPaymentAt?: string;
}
export const virtualAccountStore = createStore<VirtualAccount[]>("virtual_accounts", []);

/** What the server answers after accepting a registrant. */
export interface AcceptResult {
  nis: string;
  student: string;
  className: string;
  room: string;
  academicYear: string;
  studentLogin: string;
  guardianLogin: string;
  siblingOf: string | null;
  va: { bankName: string; vaNumber: string } | null;
  outbox: { id: string; to: string; status: string; body: string; automatic: boolean };
}

/** Stamp the server puts on a registration once the santri is accepted. */
export interface Acceptance {
  nis: string;
  at: string;
  by: string;
  studentLogin: string;
  guardianLogin: string;
  guardianId?: string;
  vaNumber: string | null;
  vaBank: string | null;
  outboxId: string;
}

export const educationTierStore = createStore<EducationTier[]>("education_tiers", DEFAULT_TIERS);

/** wa.me link that opens WhatsApp with the message filled in (used while no WhatsApp provider is connected). */
export const waLink = (to: string, body: string) => `https://wa.me/${to}?text=${encodeURIComponent(body)}`;

/** The acceptance stamp of a registration, if the santri has been accepted. */
export const registrationAcceptance = (r: object | null | undefined): Acceptance | undefined =>
  ((r as { acceptance?: Acceptance | null } | null | undefined)?.acceptance ?? undefined) || undefined;
