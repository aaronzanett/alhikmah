import { and, eq, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "./db/client";
import { records } from "./db/schema";
import { normalizeSemester } from "../src/lib/semesters";

/**
 * Records point at each other by id. Names are kept only as a display copy:
 *  - santri by NIS (`nis`; the `records.nis` column is the link, `student`/`name` the copy),
 *  - subjects by `subjectId` (grades, teaching assignments, teaching schedule),
 *  - programs by `programId` (registrations),
 *  - a wali's children by `childrenNis` (guardians).
 *
 * `deriveLinks` fills in the id when a row is saved with only a name (older screens, imports), and
 * `cascadeRename` updates the display copies when a santri, subject or program is renamed.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Conn = Db | Tx;
type Json = Record<string, unknown>;

export const SUBJECT_LINKED = ["grades", "teaching_assignments", "teaching_schedule"];
/** Older registrations used program names that were later renamed; mapped once to today's programs. */
export const LEGACY_PROGRAM_NAMES: Record<string, string> = {
  Reguler: "Kurikulum Nasional + Diniyah",
  Bilingual: "Bahasa Arab & Inggris",
  "STEM & Digital": "Robotika & Sains",
};

/** Short names used in schedules and grade imports for existing subjects. */
export const SUBJECT_ALIASES: Record<string, string> = {
  Nahwu: "Nahwu Shorof",
  Tajwid: "Al-Quran & Tajwid",
  IPA: "Ilmu Pengetahuan Alam",
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const norm = (v: string) => v.trim().toLowerCase();

async function listOf(db: Conn, collection: string) {
  return (await db.select({ id: records.id, data: records.data, nis: records.nis }).from(records).where(eq(records.collection, collection))).map((r) => ({
    id: r.id,
    nis: r.nis,
    data: r.data as Json,
  }));
}

/** Finds a subject by id, name or code (case-insensitive). */
export async function findSubject(db: Conn, ref: { id?: string | null; name?: string | null }) {
  const subjects = await listOf(db, "subjects");
  if (ref.id) {
    const byId = subjects.find((s) => s.id === ref.id);
    if (byId) return byId;
  }
  if (!ref.name) return null;
  const n = norm(SUBJECT_ALIASES[ref.name] ?? ref.name);
  return subjects.find((s) => norm(String(s.data.name ?? "")) === n) ?? subjects.find((s) => norm(String(s.data.code ?? "")) === n) ?? null;
}

export async function findProgram(db: Conn, ref: { id?: string | null; title?: string | null }) {
  const programs = await listOf(db, "programs");
  if (ref.id) {
    const byId = programs.find((p) => p.id === ref.id);
    if (byId) return byId;
  }
  if (!ref.title) return null;
  const t = norm(LEGACY_PROGRAM_NAMES[ref.title] ?? ref.title);
  return programs.find((p) => norm(String(p.data.title ?? "")) === t) ?? null;
}

/** Splits "Ahmad Fauzi, Siti Aisyah" into names. */
export const splitNames = (v: unknown) =>
  String(v ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Adds the ids a row should carry, based on the names it was saved with. The id wins when both are given. */
export async function deriveLinks(db: Conn, collection: string, data: Json): Promise<Json> {
  if (collection === "grades" && typeof data.semester === "string") {
    const semester = normalizeSemester(data.semester);
    if (semester !== data.semester) data = { ...data, semester };
  }
  if (SUBJECT_LINKED.includes(collection)) {
    const subject = await findSubject(db, { id: str(data.subjectId), name: str(data.subject) });
    if (subject) return { ...data, subjectId: subject.id, subject: String(subject.data.name ?? data.subject ?? "") };
    return data;
  }
  if (collection === "registrations") {
    const program = await findProgram(db, { id: str(data.programId), title: str(data.program) });
    if (program) return { ...data, programId: program.id, program: String(program.data.title ?? data.program ?? "") };
    return data;
  }
  if (collection === "guardians") {
    const students = await listOf(db, "students");
    const given = Array.isArray(data.childrenNis) ? (data.childrenNis as unknown[]).map(String).filter(Boolean) : [];
    // When the names were edited, they decide; otherwise keep the stored NIS list.
    const byName = splitNames(data.children)
      .map((name) => students.find((s) => norm(String(s.data.name ?? "")) === norm(name))?.nis)
      .filter((n): n is string => !!n);
    const nisList = [...new Set(byName.length ? byName : given)];
    const names = nisList.map((nis) => String(students.find((s) => s.nis === nis)?.data.name ?? "")).filter(Boolean);
    return { ...data, childrenNis: nisList, children: names.length ? names.join(", ") : (data.children ?? "") };
  }
  return data;
}

const STUDENT_NAME_FIELDS = ["student", "studentName", "subject", "name"];

/**
 * Called after a row is saved. When a santri, subject or program got a new name, updates the copies of that name
 * kept on the rows that link to it, so lists, reports and filters stay right.
 */
export async function cascadeRename(tx: Tx, collection: string, id: string, prev: Json | undefined, next: Json, nis: string | null) {
  if (!prev) return;
  if (collection === "students" && nis) {
    const from = str(prev.name);
    const to = str(next.name);
    if (!from || !to || from === to) return;
    const rows = await tx.select().from(records).where(and(eq(records.nis, nis), ne(records.collection, "students")));
    for (const r of rows) {
      const data = { ...(r.data as Json) };
      let changed = false;
      for (const f of STUDENT_NAME_FIELDS) {
        if (data[f] === from) {
          data[f] = to;
          changed = true;
        }
      }
      if (changed) await tx.update(records).set({ data, updatedAt: sql`now()` }).where(and(eq(records.collection, r.collection), eq(records.id, r.id)));
    }
    const guardians = await tx.select().from(records).where(and(eq(records.collection, "guardians"), sql`${records.data}->'childrenNis' ? ${nis}`));
    for (const g of guardians) {
      const data = g.data as Json;
      const names = splitNames(data.children).map((n) => (n === from ? to : n));
      await tx.update(records).set({ data: { ...data, children: names.join(", ") }, updatedAt: sql`now()` }).where(and(eq(records.collection, "guardians"), eq(records.id, g.id)));
    }
    return;
  }
  if (collection === "subjects") {
    const to = str(next.name);
    if (!to || to === str(prev.name)) return;
    await tx
      .update(records)
      .set({ data: sql`${records.data} || ${JSON.stringify({ subject: to })}::jsonb`, updatedAt: sql`now()` })
      .where(and(inArray(records.collection, SUBJECT_LINKED), sql`${records.data}->>'subjectId' = ${id}`));
    return;
  }
  if (collection === "programs") {
    const to = str(next.title);
    if (!to || to === str(prev.title)) return;
    await tx
      .update(records)
      .set({ data: sql`${records.data} || ${JSON.stringify({ program: to })}::jsonb`, updatedAt: sql`now()` })
      .where(and(eq(records.collection, "registrations"), sql`${records.data}->>'programId' = ${id}`));
  }
}
