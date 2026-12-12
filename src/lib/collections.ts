import type { Permission } from "../types/auth";

/**
 * Access rules for every module that is stored in the database `records` table.
 * Shared by the server (enforcement) and the browser (sync), so both agree on ids and rules.
 *
 * Staff:
 *  - `read`: "public" (no login), "staff" (any signed-in staff member) or a list of permissions (any one is enough).
 *  - `write`: permissions allowed to create/update/delete (any one is enough).
 *  - Non-global staff only see and change rows of their own branch (rows without a branch are shared).
 * Wali/santri ("family"):
 *  - `family.read`: "nis" = only rows about their santri, "branch" = rows of their branch, "all" = everything,
 *    "thread" = chat messages in their santri's threads.
 *  - `family.write`: which changes they may make to those rows. `fields` lists the only fields an update may change
 *    (and `values` the only values it may set them to); `create` lists the only fields a new row may carry plus the
 *    values the server forces on it (status, sender). Anything else in the request is dropped.
 *  - `family.guardianOnly`: santri accounts cannot read or write it (chat, permissions, leave, pocket limits…).
 */
export type FamilyScope = "nis" | "branch" | "all" | "thread";

export interface CollectionRule {
  /** "list" = array of records (default); "doc" = one settings object. */
  kind?: "list" | "doc";
  /** Field that identifies a record. Default "id". */
  idKey?: string;
  read: "public" | "staff" | Permission[];
  write: Permission[];
  family?: {
    read: FamilyScope;
    write?: "create" | "update" | "both";
    fields?: string[];
    values?: Record<string, unknown[]>;
    create?: { fields: string[]; defaults?: Record<string, unknown> };
    guardianOnly?: boolean;
  };
  /** Records can only be added, never changed or removed (audit trail). */
  appendOnly?: boolean;
  /** Visitors without an account may submit new records (website forms); they can never read them back. */
  publicCreate?: boolean;
  /** Fields forced on records created by visitors (they may never set their own status, payment or score). */
  publicDefaults?: Record<string, unknown>;
  /** For public collections: rows visible to people who cannot edit the module (e.g. only published news).
   *  Matched against the row's `status` field, or `isActive` for rows that use that name. */
  publicStatus?: string[];
  /**
   * Every row belongs to one branch. Non-global staff always save into their own branch; global staff must pick one.
   * Without this, a row with no branch is shared by every branch.
   */
  branchRequired?: boolean;
  /**
   * Daily logs that grow every day: the screen gets only the last `days` days (by the ISO date in `field`).
   * Older rows stay in the database and in backups.
   */
  recentDays?: { field: string; days: number };
  /**
   * Fields only the server changes once a row exists (balances, ledgers). A save from a page keeps the stored
   * value, so a stale copy on screen can never undo a payment or a till transaction.
   */
  serverFields?: string[];
  /** Stored in its own table instead of `records` (handled by a server adapter). */
  table?: "branches" | "users";
}

const STAFF = "staff" as const;

export const COLLECTIONS = {
  // ─── Website content (public) ───
  hero_slides: { read: "public", write: ["content_hero.manage"] },
  hero_quotes: { read: "public", write: ["content_hero.manage"] },
  hero_quote_settings: { kind: "doc", read: "public", write: ["content_hero.manage"] },
  "home-about": { kind: "doc", read: "public", write: ["content_home.manage"] },
  "home-facilities": { kind: "doc", read: "public", write: ["content_home.manage"] },
  "home-facility-items": { read: "public", write: ["content_home.manage"] },
  "home-stats": { read: "public", write: ["content_home.manage"] },
  "home-testimonials": { read: "public", write: ["content_home.manage"], publicStatus: ["Aktif"] },
  // Registration managers also set each program's admission status, quota and SPP.
  programs: { read: "public", write: ["content_programs.manage", "content_registration.manage"] },
  "registration-steps": { read: "public", write: ["content_registration.manage"] },
  "registration-faq": { read: "public", write: ["content_registration.manage"] },

  // ─── Santri & akademik ───
  students: { read: STAFF, write: ["students.manage", "academic_year.manage"], family: { read: "nis" } },
  attendance: { read: STAFF, write: ["attendance.manage"], family: { read: "nis" }, recentDays: { field: "date", days: 400 } },
  tahfidz_targets: { idKey: "nis", read: STAFF, write: ["tahfidz.manage"], family: { read: "nis" } },
  tahfidz_logs: { read: STAFF, write: ["tahfidz.manage"], family: { read: "nis" } },
  alumni: { read: ["alumni.view", "academic_year.manage"], write: ["academic_year.manage", "alumni.view"] },

  // ─── Kesantrian ───
  violation_types: { read: STAFF, write: ["discipline.manage"], family: { read: "all" } },
  violations: { read: STAFF, write: ["discipline.manage", "leave.manage"], family: { read: "nis", guardianOnly: true } },
  warning_letters: { read: STAFF, write: ["discipline.manage"], family: { read: "nis", guardianOnly: true } },
  discipline_thresholds: { kind: "doc", read: STAFF, write: ["discipline.manage"], family: { read: "all" } },
  // A guardian asks; only the musyrif decides (status, approver, check-out/in are staff fields).
  leave_requests: {
    read: STAFF, write: ["leave.manage"],
    family: {
      read: "nis", write: "create", guardianOnly: true,
      create: { fields: ["id", "nis", "student", "room", "type", "reason", "pickupBy", "departAt", "expectedReturn", "createdAt"], defaults: { status: "Menunggu", requestedBy: "Wali" } },
    },
  },
  clinic_visits: { read: ["clinic.view", "attendance.view", "dashboard.view"], write: ["clinic.manage"], family: { read: "nis", guardianOnly: true } },
  visit_schedules: { read: STAFF, write: ["visitors.manage"], family: { read: "branch", guardianOnly: true } },
  // Guardians book a slot and may cancel it; attendance is marked by staff.
  visit_bookings: {
    read: STAFF, write: ["visitors.manage"],
    family: {
      read: "nis", write: "both", guardianOnly: true, fields: ["status"], values: { status: ["Batal"] },
      create: { fields: ["id", "date", "scheduleId", "slot", "nis", "student", "guardian", "visitors"], defaults: { status: "Terjadwal" } },
    },
  },
  visitor_logs: { read: ["visitors.view"], write: ["visitors.manage"] },

  // ─── Guru & honorarium ───
  teachers: { read: STAFF, write: ["teachers.manage"] },
  teaching_assignments: { read: STAFF, write: ["teachers.manage"] },
  teaching_schedule: { read: STAFF, write: ["teachers.manage"], family: { read: "branch" } },
  teacher_attendance: { read: STAFF, write: ["teachers.manage"], recentDays: { field: "date", days: 400 } },
  payroll_runs: { read: ["payroll.view"], write: ["payroll.manage"] },

  // ─── Keuangan ───
  bills: { read: STAFF, write: ["bills.manage"], family: { read: "nis" } },
  pocket_accounts: {
    idKey: "nis",
    read: STAFF,
    write: ["pocket_money.manage"],
    family: { read: "nis", write: "update", guardianOnly: true, fields: ["dailyLimit", "perTransactionLimit", "status"] },
    serverFields: ["balance"],
  },
  pocket_txs: { read: STAFF, write: ["pocket_money.manage"], family: { read: "nis", guardianOnly: true } },

  // ─── Komunikasi ───
  notif_templates: { idKey: "key", read: ["notifications.view"], write: ["notifications.manage"] },
  announcements: { read: ["notifications.view"], write: ["notifications.manage"] },
  delivery_logs: { read: ["notifications.view"], write: ["notifications.manage"] },
  guardian_inbox: {
    read: ["notifications.view"], write: ["notifications.manage"],
    family: { read: "nis", write: "update", guardianOnly: true, fields: ["read"], values: { read: [true] } },
  },
  // Guardian ↔ musyrif chat. A guardian opens a thread and may reopen it; the server sets who is speaking.
  chat_threads: {
    read: ["messages.view"], write: ["messages.view"],
    family: {
      read: "nis", write: "both", guardianOnly: true, fields: ["status"], values: { status: ["Terbuka"] },
      create: { fields: ["id", "nis", "student", "subject"], defaults: { status: "Terbuka", musyrif: "Musyrif asrama" } },
    },
  },
  chat_messages: {
    read: ["messages.view"], write: ["messages.view"],
    family: {
      read: "thread", write: "both", guardianOnly: true, fields: ["read"], values: { read: [true] },
      create: { fields: ["id", "threadId", "body", "at"], defaults: { from: "wali", read: false } },
    },
  },

  // ─── Sistem & UU PDP ───
  // Every staff action appends here; the server stamps who, when and which role (server/collections.ts).
  audit_log: { read: ["audit.view", "dashboard.view"], write: ["dashboard.view"], appendOnly: true },
  pdp_requests: {
    read: ["privacy.manage"], write: ["privacy.manage"],
    family: {
      read: "nis", write: "create", guardianOnly: true,
      create: { fields: ["id", "receivedAt", "requester", "relation", "subject", "right", "detail"], defaults: { status: "Baru" } },
    },
  },
  // Consent changes are new rows (the history is the record), never edits.
  pdp_consents: {
    read: ["privacy.manage"], write: ["privacy.manage"],
    family: {
      read: "nis", write: "create", guardianOnly: true,
      create: { fields: ["id", "subject", "nis", "givenBy", "purpose", "granted", "at", "channel"] },
    },
  },
  pdp_retention: { read: ["privacy.manage"], write: ["privacy.manage"] },
  pdp_incidents: { read: ["privacy.manage"], write: ["privacy.manage"] },
  pdp_ropa: { read: ["privacy.manage"], write: ["privacy.manage"] },
  backup_config: { kind: "doc", read: ["backup.manage"], write: ["backup.manage"] },
  backup_runs: { read: ["backup.manage"], write: ["backup.manage"] },

  // ─── Master data & accounts (own tables) ───
  branches: { table: "branches", read: STAFF, write: ["branches.manage"], family: { read: "all" } },
  users: { table: "users", read: ["users.view"], write: ["users.manage"] },

  // ─── Akademik & asrama ───
  classes: { read: STAFF, write: ["classes.manage"], family: { read: "branch" } },
  /** Jenjang (e.g. MTs VII–IX, MA X–XII): drives the level list for classes and year-end promotion. */
  education_tiers: { read: STAFF, write: ["academic_year.manage", "classes.manage"] },
  subjects: { read: STAFF, write: ["subjects.manage"], family: { read: "all" } },
  grades: { read: STAFF, write: ["grades.manage"], family: { read: "nis" } },
  rooms: { read: STAFF, write: ["rooms.manage"] },
  inventory: { read: ["inventory.view"], write: ["inventory.manage"], branchRequired: true },
  guardians: { read: ["guardians.view", "students.view"], write: ["guardians.manage"] },

  // ─── Keuangan ───
  payments: { read: ["payments.view", "dashboard.view"], write: ["payments.manage"], family: { read: "nis" } },
  expenses: { read: ["expenses.view"], write: ["expenses.manage"] },
  savings: { read: ["savings.view"], write: ["savings.manage"], family: { read: "nis" }, serverFields: ["balance", "transactions"] },

  // ─── Website & PSB ───
  news: { read: "public", write: ["content_news.manage"], publicStatus: ["Terbit"] },
  gallery: { read: "public", write: ["content_gallery.manage"], publicStatus: ["Aktif"] },
  contact_info: { read: "public", write: ["content_contact.manage"], publicStatus: ["Aktif"] },
  contact_messages: { read: ["content_messages.view"], write: ["content_messages.manage"], publicCreate: true, publicDefaults: { status: "Belum Dibaca" } },
  registrations: {
    read: ["registrations.view"],
    write: ["registrations.manage"],
    publicCreate: true,
    // Payment is confirmed only by the payment gateway (server/payments), selection results only by the committee.
    publicDefaults: { status: "Baru Mendaftar", paymentStatus: "Belum Bayar", testScore: 0 },
    // Set once, by the server, when the santri is accepted (POST /api/admissions/:id/accept).
    serverFields: ["acceptance"],
  },
  /** How acceptance creates accounts, NIS and VA, and the WhatsApp message (src/lib/admissionSettings.ts). */
  admission_settings: { kind: "doc", read: ["registrations.view"], write: ["registrations.manage"] },
  /** Messages to guardians (login details, VA). Written only by the server; passwords are blanked once sent. */
  wa_outbox: { read: ["registrations.view"], write: [] },
  /** One permanent virtual account per santri, created on acceptance. Written only by the server. */
  virtual_accounts: { idKey: "nis", read: STAFF, write: [], family: { read: "nis" }, serverFields: ["credit"] },
  "registration-schedule": { read: "public", write: ["content_registration.manage"] },
  "registration-requirements": { read: "public", write: ["content_registration.manage"] },
  "registration-costs": { read: "public", write: ["content_registration.manage"] },
  psb_fee_config: { kind: "doc", read: "public", write: ["content_registration.manage"] },
  /** Gateway settings (enabled channels, manual-transfer accounts). API keys live in the server .env, never here. */
  payment_settings: { kind: "doc", read: "public", write: ["payments.manage"] },
  psb_status_steps: { read: ["registrations.view"], write: ["registrations.manage"] },

  // ─── Pengaturan situs & sistem ───
  site_branding: { kind: "doc", read: "public", write: ["settings.manage"] },
  // Theme, maintenance mode and tutorials are changed from the Developer menu only.
  site_theme: { kind: "doc", read: "public", write: ["developer.access"] },
  site_maintenance: { kind: "doc", read: "public", write: ["developer.access"] },
  site_profile: { kind: "doc", read: "public", write: ["settings.manage"] },
  site_socials: { read: "public", write: ["settings.manage"] },
  system_settings: { kind: "doc", read: ["settings.view"], write: ["settings.manage"] },
  option_lists: { kind: "doc", read: STAFF, write: ["classes.manage", "subjects.manage"] },
  report_card_config: { kind: "doc", read: ["grades.view"], write: ["grades.manage"] },
  report_card_templates: { read: ["grades.view"], write: ["grades.manage"] },
  tutorial_content: { kind: "doc", read: "public", write: ["developer.access"] },
} satisfies Record<string, CollectionRule>;

export type CollectionKey = keyof typeof COLLECTIONS;

export function getCollectionRule(key: string): CollectionRule | undefined {
  return Object.prototype.hasOwnProperty.call(COLLECTIONS, key) ? (COLLECTIONS as Record<string, CollectionRule>)[key] : undefined;
}

export const idKeyOf = (rule: CollectionRule) => rule.idKey ?? "id";
