/**
 * One-time (and safe to repeat) data repair for records saved before ids were used as links:
 *  1. inventory items without a branch are assigned to the main branch ("Pusat", or the first branch);
 *  2. subjects that grades or teaching rows mention but that don't exist are created;
 *  3. grades / teaching rows get `subjectId`, registrations `programId`, guardians `childrenNis`;
 *     (grades also get their semester in the "Ganjil 2024/2025" form);
 *  4. rows that have a NIS column but no `nis` field get it copied into their data;
 *  5. images and templates saved inside records as data URLs are moved to the `files` table (the record keeps a link);
 *  6. numbers saved as text by older forms ("750000", "8") are stored as numbers.
 *
 * Usage: npm run db:link            (apply)
 *        npm run db:link -- --dry   (only report)
 */
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { deriveLinks, findSubject, SUBJECT_LINKED } from "../links";
import { FileError, storeFile } from "../files";
import { db, pool } from "./client";
import { branches, records } from "./schema";

type Json = Record<string, unknown>;
const dry = process.argv.includes("--dry");
const report: string[] = [];

async function main() {
  await db.transaction(async (tx) => {
    // 1. Inventory branch.
    const [main] = await tx.select({ key: branches.key }).from(branches).orderBy(sql`${branches.key} <> 'Pusat'`, asc(branches.id)).limit(1);
    const unbranched = await tx.select().from(records).where(and(eq(records.collection, "inventory"), isNull(records.branchKey)));
    if (unbranched.length && main) {
      for (const r of unbranched) {
        await tx
          .update(records)
          .set({ branchKey: main.key, data: { ...(r.data as Json), branch: main.key }, updatedAt: sql`now()` })
          .where(and(eq(records.collection, "inventory"), eq(records.id, r.id)));
      }
      report.push(`inventory: ${unbranched.length} item(s) assigned to branch "${main.key}"`);
    }

    // 2. Missing subjects.
    const linked = await tx.select().from(records).where(inArray(records.collection, SUBJECT_LINKED));
    const missing = new Set<string>();
    for (const r of linked) {
      const name = String((r.data as Json).subject ?? "").trim();
      if (name && !(r.data as Json).subjectId && !(await findSubject(tx, { name }))) missing.add(name);
    }
    if (missing.size) {
      const ids = (await tx.select({ id: records.id }).from(records).where(eq(records.collection, "subjects"))).map((r) => r.id);
      let n = Math.max(0, ...ids.map((id) => Number(id.replace(/\D/g, "")) || 0));
      const [{ maxPos }] = await tx.select({ maxPos: sql<number>`coalesce(max(${records.position}), 0)` }).from(records).where(eq(records.collection, "subjects"));
      let pos = Number(maxPos);
      for (const name of missing) {
        const id = `SBJ${String(++n).padStart(3, "0")}`;
        const code = name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
        await tx.insert(records).values({
          collection: "subjects",
          id,
          data: { id, name, code, category: "Umum", hoursPerWeek: 2 },
          position: ++pos,
        });
      }
      report.push(`subjects: created ${[...missing].join(", ")} (used by grades/schedules but missing)`);
    }

    // 3. Ids on linking rows.
    const targets = await tx.select().from(records).where(inArray(records.collection, [...SUBJECT_LINKED, "registrations", "guardians"]));
    const counts: Record<string, number> = {};
    const unresolved: string[] = [];
    for (const r of targets) {
      const before = r.data as Json;
      const after = await deriveLinks(tx, r.collection, before);
      if (JSON.stringify(after) !== JSON.stringify(before)) {
        counts[r.collection] = (counts[r.collection] ?? 0) + 1;
        await tx.update(records).set({ data: after, updatedAt: sql`now()` }).where(and(eq(records.collection, r.collection), eq(records.id, r.id)));
      }
      if (r.collection === "registrations" && !after.programId) unresolved.push(`registration ${r.id} ("${String(before.program ?? "")}")`);
      if (SUBJECT_LINKED.includes(r.collection) && before.subject && !after.subjectId) unresolved.push(`${r.collection} ${r.id} ("${String(before.subject)}")`);
    }
    for (const [c, n] of Object.entries(counts)) report.push(`${c}: ${n} row(s) linked by id`);
    if (unresolved.length) report.push(`not linked (no match): ${unresolved.join("; ")}`);

    // 4. NIS inside the data.
    const res = await tx.execute(sql`
      update records set data = data || jsonb_build_object('nis', nis)
      where nis is not null and not (data ? 'nis') and collection <> 'students'`);
    if (res.rowCount) report.push(`nis copied into ${res.rowCount} row(s)`);

    // 5. Inline files.
    const inline = await tx.select().from(records).where(sql`${records.data}::text like '%"data:%;base64,%'`);
    let moved = 0;
    const skipped: string[] = [];
    const walk = async (v: unknown, where: string): Promise<unknown> => {
      if (typeof v === "string" && v.startsWith("data:") && v.includes(";base64,")) {
        try {
          moved++;
          return await storeFile(tx, v, null);
        } catch (e) {
          moved--;
          if (e instanceof FileError) skipped.push(`${where} (${e.message})`);
          else throw e;
          return v;
        }
      }
      if (Array.isArray(v)) return Promise.all(v.map((x, i) => walk(x, `${where}[${i}]`)));
      if (v && typeof v === "object") {
        const out: Json = {};
        for (const [k, x] of Object.entries(v as Json)) out[k] = await walk(x, `${where}.${k}`);
        return out;
      }
      return v;
    };
    for (const r of inline) {
      const data = await walk(r.data, `${r.collection}/${r.id}`);
      await tx.update(records).set({ data: data as Json, updatedAt: sql`now()` }).where(and(eq(records.collection, r.collection), eq(records.id, r.id)));
    }
    if (moved) report.push(`files: ${moved} inline image(s)/template(s) moved to the files table`);
    if (skipped.length) report.push(`files not moved: ${skipped.join("; ")}`);

    // 6. Numbers stored as text.
    let numbers = 0;
    for (const [collection, fields] of Object.entries(NUMERIC_FIELDS)) {
      for (const field of fields) {
        const r = await tx.execute(sql`
          update records set data = jsonb_set(data, array[${field}], to_jsonb((data->>${field})::numeric))
          where collection = ${collection} and jsonb_typeof(data->${field}) = 'string' and data->>${field} ~ '^-?[0-9]+(.[0-9]+)?$'`);
        numbers += r.rowCount ?? 0;
      }
    }
    if (numbers) report.push(`numbers: ${numbers} value(s) stored as numbers instead of text`);

    if (dry) throw new DryRun();
  });
}

class DryRun extends Error {}

/** Fields that hold amounts or counts. Rupiah amounts are whole numbers. */
const NUMERIC_FIELDS: Record<string, string[]> = {
  bills: ["amount", "discount", "total"],
  payments: ["base", "fee", "amount"],
  expenses: ["amount"],
  rooms: ["capacity", "floor"],
  subjects: ["hoursPerWeek"],
  inventory: ["quantity"],
  classes: ["students"],
};

main()
  .then(() => console.warn((report.length ? report : ["nothing to change"]).map((l) => `✓ ${l}`).join("\n")))
  .catch((e) => {
    if (e instanceof DryRun) return console.warn(["(dry run, nothing saved)", ...report].join("\n"));
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
