import { sql } from "drizzle-orm";
import { boolean, check, customType, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const USER_ROLES = [
  "developer",
  "super_admin",
  "branch_admin",
  "treasurer",
  "academic_staff",
  "dormitory_supervisor",
  "guardian",
  "student",
] as const;

export const branches = pgTable(
  "branches",
  {
    id: text("id").primaryKey(), // e.g. BR001
    /** Short key the app uses everywhere for scoping, e.g. "Pusat", "Cabang 1". */
    key: text("key").notNull().unique(),
    name: text("name").notNull(),
    location: text("location").notNull().default(""),
    status: text("status").notNull().default("Aktif"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [check("branches_status_check", sql`${t.status} in ('Aktif', 'Nonaktif')`)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    /** Optional login name, e.g. a student's NIS. */
    username: text("username"),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: USER_ROLES }).notNull(),
    branchKey: text("branch_key").references(() => branches.key, { onUpdate: "cascade", onDelete: "set null" }),
    /** For guardian/student accounts: NIS of the linked santri. */
    studentNis: text("student_nis"),
    avatar: text("avatar"),
    status: text("status").notNull().default("Aktif"),
    /** Set on accounts created for someone else (PSB acceptance, password reset): they must pick their own password first. */
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: timestamptz("locked_until"),
    lastLoginAt: timestamptz("last_login_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    // Case-insensitive uniqueness for login identifiers.
    uniqueIndex("users_email_lower_key").on(sql`lower(${t.email})`),
    uniqueIndex("users_username_lower_key").on(sql`lower(${t.username})`).where(sql`${t.username} is not null`),
    index("users_branch_key_idx").on(t.branchKey),
    check("users_role_check", sql`${t.role} in ('developer','super_admin','branch_admin','treasurer','academic_staff','dormitory_supervisor','guardian','student')`),
    check("users_status_check", sql`${t.status} in ('Aktif', 'Nonaktif')`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    /** SHA-256 of the session token; the raw token only ever lives in the browser cookie. */
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamptz("expires_at").notNull(),
    lastActiveAt: timestamptz("last_active_at").notNull().defaultNow(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId), index("sessions_expires_at_idx").on(t.expiresAt)],
);

/**
 * Records of every module listed in `src/lib/collections.ts`, one row per record.
 * The record itself is `data`; `branch_key` and `nis` are copied out of it so the server can scope access with indexes.
 * Singleton settings ("doc" collections) are stored as one row with id `_doc`.
 */
export const records = pgTable(
  "records",
  {
    collection: text("collection").notNull(),
    id: text("id").notNull(),
    data: jsonb("data").notNull(),
    branchKey: text("branch_key"),
    nis: text("nis"),
    /** Display order within the collection (the order the app last saved). */
    position: integer("position").notNull().default(0),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [
    primaryKey({ columns: [t.collection, t.id] }),
    index("records_collection_position_idx").on(t.collection, t.position),
    index("records_collection_branch_idx").on(t.collection, t.branchKey),
    index("records_collection_nis_idx").on(t.collection, t.nis),
    index("records_updated_by_idx").on(t.updatedBy),
  ],
);

function timestamptz(name: string) {
  return timestamp(name, { withTimezone: true });
}

export type UserRow = typeof users.$inferSelect;
export type BranchRow = typeof branches.$inferSelect;
export type RecordRow = typeof records.$inferSelect;

// ─── Online payments (see server/payments) ───

/**
 * One row per payment attempt: the amount the server worked out, the channel the payer chose, and what the
 * gateway gave back (VA number, QR payload…). The paid record (registration / bill) is updated when the gateway
 * confirms the payment through its webhook.
 */
export const paymentIntents = pgTable(
  "payment_intents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Order id sent to the gateway; unique per attempt. */
    orderId: text("order_id").notNull().unique(),
    /** "registration" (PSB fee) or "bill" (tagihan santri). */
    purpose: text("purpose").notNull(),
    /** Id of the paid record in `records` (registrations / bills). */
    referenceId: text("reference_id").notNull(),
    nis: text("nis"),
    branchKey: text("branch_key"),
    payerName: text("payer_name").notNull().default(""),
    payerEmail: text("payer_email"),
    payerPhone: text("payer_phone"),
    description: text("description").notNull().default(""),
    provider: text("provider").notNull(),
    /** Channel code from src/lib/payments/channels.ts, e.g. va_bca, qris. */
    method: text("method").notNull(),
    channelType: text("channel_type").notNull(),
    /** The gateway's own id for this charge. */
    providerRef: text("provider_ref"),
    baseAmount: integer("base_amount").notNull(),
    feeAmount: integer("fee_amount").notNull().default(0),
    totalAmount: integer("total_amount").notNull(),
    status: text("status").notNull().default("pending"),
    instructions: jsonb("instructions").notNull().default({}),
    expiresAt: timestamptz("expires_at").notNull(),
    paidAt: timestamptz("paid_at"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("payment_intents_reference_idx").on(t.purpose, t.referenceId),
    index("payment_intents_provider_ref_idx").on(t.provider, t.providerRef),
    index("payment_intents_open_idx").on(t.status).where(sql`${t.status} in ('pending', 'review')`),
    index("payment_intents_created_by_idx").on(t.createdBy),
    check("payment_intents_purpose_check", sql`${t.purpose} in ('registration', 'bill', 'savings', 'pocket_topup')`),
    check("payment_intents_status_check", sql`${t.status} in ('pending','review','paid','failed','expired','cancelled')`),
    check("payment_intents_amounts_check", sql`${t.baseAmount} >= 0 and ${t.feeAmount} >= 0 and ${t.totalAmount} = ${t.baseAmount} + ${t.feeAmount}`),
  ],
);

/** Every gateway notification, kept for auditing; the unique key makes repeated webhooks harmless. */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    /** The gateway's notification id (or a hash of the body when it has none). */
    eventId: text("event_id").notNull(),
    intentId: uuid("intent_id").references(() => paymentIntents.id, { onDelete: "cascade" }),
    status: text("status"),
    payload: jsonb("payload").notNull(),
    receivedAt: timestamptz("received_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("payment_events_provider_event_key").on(t.provider, t.eventId), index("payment_events_intent_idx").on(t.intentId)],
);

export type PaymentIntentRow = typeof paymentIntents.$inferSelect;

/**
 * Uploaded files: images (news, gallery, hero, programs, logo, …) and report-card templates (PDF/DOCX). Records keep only the link `/api/files/<id>`, so lists stay
 * small and each image is downloaded once and cached by the browser.
 */
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    bytes: bytea("bytes").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [check(
      "files_mime_check",
      sql`${t.mime} in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')`,
    )],
);
