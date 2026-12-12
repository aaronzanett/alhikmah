/**
 * Imports the starting data of every module (the same defaults the app used to keep in the browser)
 * into the `records` table. Collections that already have data are left alone unless --force is given.
 *
 * Usage: npm run db:seed:data                    (only empty collections)
 *        npm run db:seed:data -- --only=bills,news (reset just these collections to the defaults)
 *        npm run db:seed:data -- --force         (replace everything with the defaults)
 */
import { and, eq, sql } from "drizzle-orm";
import { createServer } from "vite";
import { COLLECTIONS, getCollectionRule, idKeyOf } from "../../src/lib/collections";
import { deriveScope, DOC_ID, type StudentLookup } from "../collections";
import { db, pool } from "./client";
import { records } from "./schema";

type Json = Record<string, unknown>;
const force = process.argv.includes("--force");
const only = new Set((process.argv.find((a) => a.startsWith("--only="))?.slice(7) ?? "").split(",").filter(Boolean));

async function loadDefaults(): Promise<Record<string, unknown>> {
  // The data modules import images and use `@/` paths, so load them through Vite like the app does.
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
  try {
    const mod = await vite.ssrLoadModule("/src/data/allStores.ts");
    return mod.defaultSnapshot() as Record<string, unknown>;
  } finally {
    await vite.close();
  }
}

async function main() {
  const snapshot = await loadDefaults();
  const students = (snapshot.students as Json[]) ?? [];
  const threads = (snapshot.chat_threads as Json[]) ?? [];
  const pick = (s: Json | undefined) => (s ? { nis: String(s.nis), branch: (s.branch as string) ?? null } : null);
  const lookup: StudentLookup = {
    byNis: async (nis) => pick(students.find((s) => s.nis === nis)),
    byName: async (name) => pick(students.find((s) => String(s.name).toLowerCase() === name.toLowerCase())),
    threadNis: async (id) => (threads.find((t) => t.id === id)?.nis as string | undefined) ?? null,
  };

  const unknown = Object.keys(snapshot).filter((k) => !getCollectionRule(k));
  if (unknown.length) console.warn(`No access rule for: ${unknown.join(", ")} (skipped — add them to src/lib/collections.ts)`);

  let seeded = 0;
  for (const key of Object.keys(COLLECTIONS)) {
    const rule = getCollectionRule(key)!;
    if (rule.table) continue; // branches & users are seeded by `npm run db:seed`
    if (only.size && !only.has(key)) continue;
    const value = snapshot[key];
    if (value === undefined) {
      console.warn(`${key}: no default data found (skipped)`);
      continue;
    }
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(records).where(eq(records.collection, key));
    if (count > 0 && !force && !only.has(key)) continue;

    await db.transaction(async (tx) => {
      await tx.delete(records).where(and(eq(records.collection, key)));
      if (rule.kind === "doc") {
        await tx.insert(records).values({ collection: key, id: DOC_ID, data: value as Json });
        return;
      }
      const items = value as Json[];
      const rows = [];
      const seen = new Set<string>();
      for (const [i, item] of items.entries()) {
        const id = String(item[idKeyOf(rule)] ?? "");
        if (!id || seen.has(id)) continue;
        seen.add(id);
        rows.push({ collection: key, id, data: item, position: i, ...(await deriveScope(key, item, lookup)) });
      }
      for (let i = 0; i < rows.length; i += 500) await tx.insert(records).values(rows.slice(i, i + 500));
    });
    seeded++;
    console.warn(`${key}: ${rule.kind === "doc" ? "settings" : `${(value as unknown[]).length} records`}`);
  }
  console.warn(seeded ? `Imported ${seeded} module(s).` : "All modules already have data (use --force to reset).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
