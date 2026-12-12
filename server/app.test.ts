// @vitest-environment node
/**
 * API integration tests against a real, throwaway PostgreSQL database.
 * Set TEST_DATABASE_URL (in `.env` or the shell) to run them, e.g.
 *   TEST_DATABASE_URL=postgres://postgres:...@localhost:5432/al_hikmah_test
 * The database is wiped (schema dropped and re-migrated) on every run, so never point it at real data.
 */
import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import * as schema from "./db/schema";
import { env } from "./env";

// The suite talks to the app as if through a reverse proxy, so each test can pose as a different visitor address.
env.TRUST_PROXY = true;
import { signSandbox } from "./payments/providers/sandbox";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.env.TEST_DATABASE_URL;
const ORIGIN = "http://localhost:8080";
const PASSWORD = "Test#Password1";

describe.skipIf(!url)("API", () => {
  let pool: pg.Pool;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let app: { request: (path: string, init?: RequestInit) => Response | Promise<Response> };
  const storage = { dir: "", encryptionKey: "test-backup-key" };

  beforeAll(async () => {
    process.env.DATABASE_URL ??= url;
    pool = new pg.Pool({ connectionString: url });
    db = drizzle(pool, { schema });
    await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
    await migrate(db, { migrationsFolder: "server/db/migrations" });
    const { createApp } = await import("./app");
    storage.dir = await mkdtemp(join(tmpdir(), "alh-backup-"));
    app = createApp(db, { appOrigin: ORIGIN, backupStorage: storage });
  });

  afterAll(async () => {
    await pool?.end();
    if (storage.dir) await rm(storage.dir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    const { hashPassword } = await import("./auth");
    await db.execute(sql`truncate records, sessions, users, branches, files cascade`);
    await db.insert(schema.branches).values([
      { id: "BR001", key: "Pusat", name: "Pesantren Pusat" },
      { id: "BR002", key: "Cabang 1", name: "Cabang 1" },
    ]);
    const passwordHash = await hashPassword(PASSWORD);
    await db.insert(schema.users).values([
      { name: "Admin", email: "Admin@Pesantren.id", role: "super_admin", passwordHash },
      { name: "Wali", email: "wali@example.com", role: "guardian", branchKey: "Pusat", studentNis: "2024031", passwordHash },
      { name: "Santri", email: "santri@pesantren.id", username: "2024031", role: "student", branchKey: "Pusat", studentNis: "2024031", passwordHash },
      { name: "Nonaktif", email: "off@pesantren.id", role: "treasurer", status: "Nonaktif", passwordHash },
      { name: "Admin Cabang", email: "cabang@pesantren.id", role: "branch_admin", branchKey: "Cabang 1", passwordHash },
      { name: "Bendahara", email: "bendahara@pesantren.id", role: "treasurer", branchKey: "Pusat", passwordHash },
      { name: "Dev", email: "dev@pesantren.id", role: "developer", passwordHash },
      { name: "Ustadz Musyrif", email: "musyrif@pesantren.id", role: "dormitory_supervisor", branchKey: "Pusat", passwordHash },
      { name: "Wali Baru", email: "walibaru@example.com", role: "guardian", branchKey: "Pusat", studentNis: "2024031", passwordHash, mustChangePassword: true },
    ]);
  });

  const login = (identifier: string, password: string, portal: "staff" | "family") =>
    app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify({ identifier, password, portal }),
    });
  const cookieOf = (res: Response) => res.headers.get("set-cookie")?.split(";")[0] ?? "";

  it("signs staff in by email (case-insensitive) and returns the session user", async () => {
    const res = await login("admin@pesantren.id", PASSWORD, "staff");
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/alh_session=.+HttpOnly/i);
    const me = await app.request("/api/auth/me", { headers: { Cookie: cookieOf(res) } });
    expect(me.status).toBe(200);
    expect((await me.json()).user).toMatchObject({ name: "Admin", role: "super_admin" });
  });

  it("signs a student in by NIS on the family portal", async () => {
    const res = await login("2024031", PASSWORD, "family");
    expect(res.status).toBe(200);
    expect((await res.json()).user).toMatchObject({ role: "student", branchId: "Pusat" });
  });

  it("rejects wrong passwords and accounts used on the wrong login page", async () => {
    expect((await login("admin@pesantren.id", "wrong", "staff")).status).toBe(401);
    expect((await login("nobody@pesantren.id", PASSWORD, "staff")).status).toBe(401);
    expect((await login("wali@example.com", PASSWORD, "staff")).status).toBe(401);
    expect((await login("admin@pesantren.id", PASSWORD, "family")).status).toBe(401);
  });

  it("refuses disabled accounts", async () => {
    expect((await login("off@pesantren.id", PASSWORD, "staff")).status).toBe(403);
  });

  it("locks the account after 5 failed attempts, even for the right password", async () => {
    for (let i = 0; i < 5; i++) await login("admin@pesantren.id", "wrong", "staff");
    const res = await login("admin@pesantren.id", PASSWORD, "staff");
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/dikunci/);
    // An unknown account gets the same answer, so a lock does not reveal that an account exists.
    expect((await login("nobody@pesantren.id", "wrong", "staff")).status).toBe(401);
  });

  it("logout ends the session on the server", async () => {
    const cookie = cookieOf(await login("admin@pesantren.id", PASSWORD, "staff"));
    await app.request("/api/auth/logout", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json", Origin: ORIGIN }, body: "{}" });
    expect((await app.request("/api/auth/me", { headers: { Cookie: cookie } })).status).toBe(401);
  });

  it("expires idle sessions", async () => {
    const cookie = cookieOf(await login("admin@pesantren.id", PASSWORD, "staff"));
    await db.execute(sql`update sessions set last_active_at = now() - interval '31 minutes'`);
    expect((await app.request("/api/auth/me", { headers: { Cookie: cookie } })).status).toBe(401);
  });

  it("stores only a hash of the session token", async () => {
    const cookie = cookieOf(await login("admin@pesantren.id", PASSWORD, "staff"));
    const token = cookie.split("=")[1];
    const rows = await db.select().from(schema.sessions);
    expect(rows).toHaveLength(1);
    expect(rows[0].id).not.toBe(token);
  });

  it("blocks cross-site and non-JSON writes", async () => {
    const evil = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
      body: JSON.stringify({ identifier: "admin@pesantren.id", password: PASSWORD, portal: "staff" }),
    });
    expect(evil.status).toBe(403);
    const form = await app.request("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "a=1" });
    expect(form.status).toBe(415);
  });

  it("requires a session for protected data", async () => {
    expect((await app.request("/api/branches")).status).toBe(401);
    const cookie = cookieOf(await login("admin@pesantren.id", PASSWORD, "staff"));
    const res = await app.request("/api/branches", { headers: { Cookie: cookie } });
    expect((await res.json()).branches).toHaveLength(2);
  });

  // ─── Module data (/api/collections) ───
  describe("collections", () => {
    const rec = (collection: string, id: string, data: Record<string, unknown>, branchKey: string | null, nis: string | null, position = 0) =>
      ({ collection, id, data: { id, ...data }, branchKey, nis, position });

    beforeEach(async () => {
      await db.insert(schema.records).values([
        rec("students", "2024031", { nis: "2024031", name: "Azzam", branch: "Pusat" }, "Pusat", "2024031"),
        rec("students", "2024099", { nis: "2024099", name: "Lain", branch: "Cabang 1" }, "Cabang 1", "2024099"),
        rec("bills", "B1", { nis: "2024031", branch: "Pusat", total: "100" }, "Pusat", "2024031", 0),
        rec("bills", "B2", { nis: "2024099", branch: "Cabang 1", total: "200" }, "Cabang 1", "2024099", 1),
        rec("home-stats", "S1", { label: "Santri" }, null, null),
        { collection: "pocket_accounts", id: "2024031", data: { nis: "2024031", balance: 50000, dailyLimit: 20000 }, branchKey: "Pusat", nis: "2024031" },
        rec("chat_threads", "TH1", { nis: "2024031" }, "Pusat", "2024031"),
        rec("chat_threads", "TH2", { nis: "2024099" }, "Cabang 1", "2024099"),
        rec("chat_messages", "M1", { threadId: "TH1", body: "a" }, "Pusat", "2024031"),
        rec("chat_messages", "M2", { threadId: "TH2", body: "b" }, "Cabang 1", "2024099"),
        rec("audit_log", "A1", { summary: "x" }, "Pusat", null),
      ]);
    });

    const as = async (identifier: string, portal: "staff" | "family" = "staff") => cookieOf(await login(identifier, PASSWORD, portal));
    const get = async (key: string, cookie?: string) => {
      const res = await app.request(`/api/collections/${key}`, { headers: cookie ? { Cookie: cookie } : {} });
      return { status: res.status, body: res.status === 200 ? await res.json() : null };
    };
    const sync = (key: string, cookie: string, body: object) =>
      app.request(`/api/collections/${key}/sync`, {
        method: "POST",
        headers: { Cookie: cookie, "Content-Type": "application/json", Origin: ORIGIN },
        body: JSON.stringify(body),
      });
    const ids = (r: { body: { items: { id: string }[] } | null }) => r.body!.items.map((i) => i.id);

    it("serves public website content without login, private data only with it", async () => {
      expect((await get("home-stats")).status).toBe(200);
      expect((await get("bills")).status).toBe(401);
      expect((await get("not_a_module")).status).toBe(404);
    });

    it("limits branch staff to their own branch", async () => {
      expect(ids(await get("bills", await as("admin@pesantren.id")))).toEqual(["B1", "B2"]);
      expect(ids(await get("bills", await as("cabang@pesantren.id")))).toEqual(["B2"]);
      const cookie = await as("cabang@pesantren.id");
      // Branch admins manage santri, but only their own branch.
      expect((await sync("students", cookie, { upsert: [{ id: "2024031", nis: "2024031", name: "Ubah", branch: "Pusat" }] })).status).toBe(403);
      expect((await sync("students", cookie, { upsert: [{ id: "2024031", nis: "2024031", name: "Pindah", branch: "Cabang 1" }] })).status).toBe(403);
      expect((await sync("students", cookie, { delete: ["2024031"] })).status).toBe(403);
      expect((await sync("students", cookie, { upsert: [{ id: "2024099", nis: "2024099", name: "Lain 2", branch: "Cabang 1" }] })).status).toBe(200);
      expect((await sync("students", cookie, { upsert: [{ id: "2024100", nis: "2024100", name: "Baru", branch: "Pusat" }] })).status).toBe(403);
    });

    it("requires the module's manage permission to write", async () => {
      const cookie = await as("bendahara@pesantren.id");
      expect((await sync("students", cookie, { upsert: [{ id: "X", nis: "X", name: "X", branch: "Pusat" }] })).status).toBe(403);
      expect((await sync("bills", cookie, { upsert: [{ id: "B3", nis: "2024031", branch: "Pusat", total: "5" }] })).status).toBe(200);
      const [row] = await db.select().from(schema.records).where(sql`collection = 'bills' and id = 'B3'`);
      expect(row).toMatchObject({ branchKey: "Pusat", nis: "2024031" });
    });

    it("shows wali/santri only their own santri's records", async () => {
      const wali = await as("wali@example.com", "family");
      expect(ids(await get("bills", wali))).toEqual(["B1"]);
      expect(ids(await get("chat_messages", wali))).toEqual(["M1"]);
      expect((await get("audit_log", wali)).status).toBe(403);
    });

    it("lets wali create only for their own santri, and only change allowed fields", async () => {
      const wali = await as("wali@example.com", "family");
      expect((await sync("leave_requests", wali, { upsert: [{ id: "L1", nis: "2024031", reason: "x" }] })).status).toBe(200);
      expect((await sync("leave_requests", wali, { upsert: [{ id: "L2", nis: "2024099", reason: "x" }] })).status).toBe(403);
      expect((await sync("bills", wali, { upsert: [{ id: "B1", nis: "2024031", total: "0" }] })).status).toBe(403);
      expect((await sync("chat_messages", wali, { upsert: [{ id: "M3", threadId: "TH2", body: "hi" }] })).status).toBe(403);
      expect((await sync("chat_messages", wali, { upsert: [{ id: "M3", threadId: "TH1", body: "hi" }] })).status).toBe(200);

      await sync("pocket_accounts", wali, { upsert: [{ nis: "2024031", balance: 9999999, dailyLimit: 10000 }] });
      const [acct] = await db.select().from(schema.records).where(sql`collection = 'pocket_accounts'`);
      expect(acct.data).toMatchObject({ balance: 50000, dailyLimit: 10000 });
    });

    it("treats santri accounts as santri, not as guardians", async () => {
      const santri = await as("santri@pesantren.id", "family");
      expect(ids(await get("bills", santri))).toEqual(["B1"]);
      expect((await get("chat_threads", santri)).status).toBe(403);
      expect((await get("chat_messages", santri)).status).toBe(403);
      // The card a parent blocked stays blocked, and the parent's limits stay.
      expect((await sync("pocket_accounts", santri, { upsert: [{ nis: "2024031", status: "Aktif", dailyLimit: 5_000_000 }] })).status).toBe(403);
      expect((await sync("leave_requests", santri, { upsert: [{ id: "LS", nis: "2024031", reason: "x" }] })).status).toBe(403);
    });

    it("never lets a guardian approve a request or speak as the musyrif", async () => {
      const wali = await as("wali@example.com", "family");
      await sync("leave_requests", wali, { upsert: [{ id: "L9", nis: "2024031", reason: "x", status: "Disetujui", approvedBy: "Saya", branch: "Cabang 1" }] });
      const [leave] = await db.select().from(schema.records).where(sql`collection = 'leave_requests' and id = 'L9'`);
      expect(leave.data).toMatchObject({ status: "Menunggu", requestedBy: "Wali" });
      expect((leave.data as Record<string, unknown>).approvedBy).toBeUndefined();
      expect(leave.branchKey).toBe("Pusat"); // the santri's branch, not the one sent
      expect(leave.data).toMatchObject({ branch: "Pusat" }); // and staff pages, which filter on it, see it
      expect((await sync("leave_requests", wali, { upsert: [{ id: "L9", nis: "2024031", status: "Disetujui" }] })).status).toBe(403);

      await sync("chat_messages", wali, { upsert: [{ id: "M7", threadId: "TH1", body: "hi", from: "musyrif", author: "Ustadz Palsu" }] });
      const [msg] = await db.select().from(schema.records).where(sql`collection = 'chat_messages' and id = 'M7'`);
      expect(msg.data).toMatchObject({ from: "wali", author: "Wali", body: "hi" });
      // Editing the musyrif's reply is refused; marking it read is fine.
      expect((await sync("chat_messages", wali, { upsert: [{ id: "M1", threadId: "TH1", body: "diubah" }] })).status).toBe(200);
      const [m1] = await db.select().from(schema.records).where(sql`collection = 'chat_messages' and id = 'M1'`);
      expect((m1.data as Record<string, unknown>).body).toBe("a");
      // A message cannot be slipped into another family's thread by claiming one's own NIS.
      expect((await sync("chat_messages", wali, { upsert: [{ id: "M8", threadId: "TH2", nis: "2024031", body: "x" }] })).status).toBe(403);
      expect((await sync("chat_messages", wali, { upsert: [{ id: "M9", threadId: "nope", nis: "2024031", body: "x" }] })).status).toBe(403);
    });

    it("blocks every read and write until a temporary password is replaced", async () => {
      const fresh = await as("walibaru@example.com", "family");
      const res = await app.request("/api/collections/bills", { headers: { Cookie: fresh } });
      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe("password_change_required");
      expect((await sync("leave_requests", fresh, { upsert: [{ id: "LX", nis: "2024031", reason: "x" }] })).status).toBe(403);
    });

    it("files a row about a santri under the santri's branch only", async () => {
      const cabang = await as("cabang@pesantren.id");
      // A Cabang 1 admin cannot reach a Pusat santri by labelling the row "Cabang 1".
      expect((await sync("violations", cabang, { upsert: [{ id: "V1", nis: "2024031", branch: "Cabang 1", points: 5 }] })).status).toBe(403);
      expect((await sync("violations", cabang, { upsert: [{ id: "V2", nis: "2024099", branch: "Cabang 1", points: 5 }] })).status).toBe(200);
    });

    it("stamps the audit trail with the real actor and never lets a new account start with a balance", async () => {
      const admin = await as("admin@pesantren.id");
      await sync("audit_log", admin, { upsert: [{ id: "A5", summary: "x", actor: "Orang Lain", role: "Developer" }] });
      const [a] = await db.select().from(schema.records).where(sql`collection = 'audit_log' and id = 'A5'`);
      expect(a.data).toMatchObject({ actor: "Admin", role: "Super Admin" });
      const bendahara = await as("bendahara@pesantren.id");
      await sync("savings", bendahara, { upsert: [{ id: "SV1", nis: "2024031", name: "Azzam", balance: 999_999, transactions: [{ amount: 999_999 }] }] });
      const [sv] = await db.select().from(schema.records).where(sql`collection = 'savings' and id = 'SV1'`);
      expect(sv.data).toMatchObject({ balance: 0, transactions: [] });
    });

    it("notifies guardians through the server, by the permission that owns the event", async () => {
      const post = (cookie: string, items: object[]) =>
        app.request("/api/notify", { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify({ items }) });
      const musyrif = await as("musyrif@pesantren.id");
      const leave = { trigger: "leave_decision", nis: "2024031", ref: "L1-ok", link: "/portal/leave", vars: { jenis: "Pulang", status: "disetujui", musyrif: "Ustadz" } };
      expect(await (await post(musyrif, [leave])).json()).toEqual({ sent: 1 });
      expect(await (await post(musyrif, [leave])).json()).toEqual({ sent: 0 }); // same ref: stored once
      // A treasurer cannot send discipline notices; a guardian cannot send any.
      expect((await post(await as("bendahara@pesantren.id"), [{ trigger: "violation_recorded", nis: "2024031" }])).status).toBe(403);
      expect((await post(await as("wali@example.com", "family"), [leave])).status).toBe(403);
      const wali = await as("wali@example.com", "family");
      const inbox = (await get("guardian_inbox", wali)).body!.items as { title: string; body: string; link: string }[];
      expect(inbox).toEqual([expect.objectContaining({ title: "Keputusan izin", link: "/portal/leave", body: "Permohonan izin Pulang untuk Azzam telah disetujui oleh Ustadz." })]);
      // Another branch's santri is skipped for branch staff.
      expect(await (await post(await as("cabang@pesantren.id"), [{ ...leave, nis: "2024031", ref: "x2" }])).json()).toEqual({ sent: 0 });
    });

    it("keeps the audit log append-only", async () => {
      const cookie = await as("admin@pesantren.id");
      expect((await sync("audit_log", cookie, { upsert: [{ id: "A2", summary: "y" }] })).status).toBe(200);
      expect((await sync("audit_log", cookie, { upsert: [{ id: "A1", summary: "changed" }] })).status).toBe(403);
      expect((await sync("audit_log", cookie, { delete: ["A1"] })).status).toBe(403);
    });

    it("saves the display order and settings documents", async () => {
      const cookie = await as("admin@pesantren.id");
      await sync("bills", cookie, { order: ["B2", "B1"] });
      expect(ids(await get("bills", cookie))).toEqual(["B2", "B1"]);

      const put = await app.request("/api/collections/home-about/doc", {
        method: "PUT",
        headers: { Cookie: cookie, "Content-Type": "application/json", Origin: ORIGIN },
        body: JSON.stringify({ doc: { title: "Baru" } }),
      });
      expect(put.status).toBe(200);
      expect((await get("home-about")).body.doc).toEqual({ title: "Baru" });
    });

    // ─── Batch 3: accounts, branches, website forms, drafts, rank ───
    const anon = (key: string, body: object, ip = "1.1.1.1") =>
      app.request(`/api/collections/${key}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: ORIGIN, "x-forwarded-for": ip },
        body: JSON.stringify(body),
      });

    it("manages real login accounts without ever returning password hashes", async () => {
      const admin = await as("admin@pesantren.id");
      const list = await get("users", admin);
      expect(list.body.items.length).toBeGreaterThan(0);
      expect(JSON.stringify(list.body)).not.toMatch(/argon2/);

      const create = await sync("users", admin, { upsert: [{ id: "NEW", name: "Guru Baru", email: "guru@pesantren.id", role: "academic_staff", branch: "Pusat", status: "Aktif", password: "GuruBaru#123" }] });
      expect(create.status).toBe(200);
      expect((await login("guru@pesantren.id", "GuruBaru#123", "staff")).status).toBe(200);

      expect((await sync("users", admin, { upsert: [{ id: "NEW2", name: "X", email: "x@pesantren.id", role: "academic_staff", branch: "Pusat", password: "short" }] })).status).toBe(400);
      expect((await sync("users", admin, { upsert: [{ id: "NEW3", name: "Dup", email: "GURU@pesantren.id", role: "treasurer", branch: "Pusat", password: "Panjang#1234" }] })).status).toBe(409);
    });

    it("keeps branch admins to accounts of their own branch", async () => {
      const cabang = await as("cabang@pesantren.id");
      // branch_admin has no users.manage permission at all
      expect((await sync("users", cabang, { upsert: [{ id: "N", name: "N", email: "n@pesantren.id", role: "treasurer", branch: "Cabang 1", password: "Panjang#1234" }] })).status).toBe(403);
    });

    it("refuses to delete a branch that still has accounts", async () => {
      const admin = await as("admin@pesantren.id");
      const res = await sync("branches", admin, { delete: ["BR001"] });
      expect(res.status).toBe(409);
      expect((await sync("branches", admin, { upsert: [{ id: "BR009", key: "Cabang 9", name: "Cabang 9", location: "Bogor", status: "Aktif" }] })).status).toBe(200);
      expect((await get("branches", admin)).body.items.map((b: { key: string }) => b.key)).toContain("Cabang 9");
    });

    it("lets visitors submit website forms but never read or overwrite them", async () => {
      const msg = { id: "MSG-1", name: "Tamu", email: "tamu@example.com", message: "Halo", status: "Belum Dibaca" };
      expect((await anon("contact_messages", { upsert: [msg] })).status).toBe(200);
      expect((await anon("contact_messages", { upsert: [{ ...msg, message: "ganti" }] })).status).toBe(403);
      expect((await anon("contact_messages", { upsert: [msg, { ...msg, id: "MSG-2" }] })).status).toBe(403);
      expect((await anon("contact_messages", { delete: ["MSG-1"] })).status).toBe(403);
      expect((await get("contact_messages")).status).toBe(401);
      expect((await anon("bills", { upsert: [{ id: "B9" }] })).status).toBe(401);
      // A logged-in wali without rights also submits as a visitor.
      expect((await sync("registrations", await as("wali@example.com", "family"), { upsert: [{ id: "PSB-2026-CALON1", studentName: "Calon" }] })).status).toBe(200);
      // Guessable numbers are refused, so no one can claim or probe other applicants' ids.
      expect((await anon("registrations", { upsert: [{ id: "PSB-2026-1234", studentName: "Tebak" }] }, "2.2.2.2")).status).toBe(403);
      const admin = await as("admin@pesantren.id");
      expect(ids(await get("contact_messages", admin))).toEqual(["MSG-1"]);
    });

    it("rate-limits website form submissions per visitor", async () => {
      const codes = [];
      for (let i = 0; i < 6; i++) codes.push((await anon("contact_messages", { upsert: [{ id: `R-${i}`, message: "x" }] }, "9.9.9.9")).status);
      expect(codes.slice(0, 5).every((c) => c === 200)).toBe(true);
      expect(codes[5]).toBe(429);
    });

    it("hides unpublished news from the public but not from editors", async () => {
      await db.insert(schema.records).values([
        rec("news", "N1", { title: "Terbit", status: "Terbit" }, null, null),
        rec("news", "N2", { title: "Draf", status: "Draf" }, null, null),
      ]);
      expect(ids(await get("news"))).toEqual(["N1"]);
      expect(ids(await get("news", await as("admin@pesantren.id")))).toEqual(["N1", "N2"]);
    });

    it("ranks a santri within their class without exposing other grades", async () => {
      await db.insert(schema.records).values([
        rec("grades", "G1", { student: "Azzam", class: "X-A", semester: "Ganjil 2025", score: 90 }, "Pusat", "2024031"),
        rec("grades", "G2", { student: "Lain", class: "X-A", semester: "Ganjil 2025", score: 95 }, "Pusat", "2024099"),
        rec("grades", "G3", { student: "Lain2", class: "X-B", semester: "Ganjil 2025", score: 80 }, "Pusat", "2024100"),
      ]);
      const wali = await as("wali@example.com", "family");
      const res = await app.request("/api/portal/grade-summary", { headers: { Cookie: wali } });
      expect((await res.json()).semesters["Ganjil 2025"]).toMatchObject({ rank: 2, totalClass: 2, parallel: 2, totalParallel: 3 });
      expect(ids(await get("grades", wali))).toEqual(["G1"]);
    });

    it("shares site settings with every visitor but lets only settings managers change them", async () => {
      const put = (cookie: string | undefined, doc: object) =>
        app.request("/api/collections/site_maintenance/doc", {
          method: "PUT",
          headers: { ...(cookie ? { Cookie: cookie } : {}), "Content-Type": "application/json", Origin: ORIGIN },
          body: JSON.stringify({ doc }),
        });
      expect((await put(undefined, { enabled: true })).status).toBe(401);
      expect((await put(await as("bendahara@pesantren.id"), { enabled: true })).status).toBe(403);
      // Maintenance mode lives in the Developer menu: even a Super Admin cannot switch it.
      expect((await put(await as("admin@pesantren.id"), { enabled: true })).status).toBe(403);
      expect((await put(await as("dev@pesantren.id"), { enabled: true, message: "Maaf" })).status).toBe(200);
      expect((await get("site_maintenance")).body.doc).toMatchObject({ enabled: true, message: "Maaf" });
      expect((await get("system_settings")).status).toBe(401);
    });
    it("keeps Developer accounts out of reach of every other role", async () => {
      const users = async (cookie: string) => (await (await app.request("/api/collections/users", { headers: { Cookie: cookie } })).json()).items as { email: string; id: string }[];
      const sync = async (cookie: string, body: object) =>
        app.request("/api/collections/users/sync", {
          method: "POST",
          headers: { Cookie: cookie, "Content-Type": "application/json", Origin: ORIGIN },
          body: JSON.stringify({ upsert: [], delete: [], ...body }),
        });
      const admin = await as("admin@pesantren.id");
      const dev = await as("dev@pesantren.id");
      expect((await users(admin)).map((u) => u.email)).not.toContain("dev@pesantren.id");
      const devRow = (await users(dev)).find((u) => u.email === "dev@pesantren.id")!;
      expect(devRow).toBeTruthy();
      const newDev = { name: "Dev 2", email: "dev2@pesantren.id", role: "developer", status: "Aktif", password: "rahasia-123" };
      expect((await sync(admin, { upsert: [newDev] })).status).toBe(403);
      expect((await sync(admin, { upsert: [{ ...newDev, id: devRow.id, email: "dev@pesantren.id", role: "super_admin" }] })).status).toBe(403);
      expect((await sync(admin, { delete: [devRow.id] })).status).toBe(403);
      expect((await sync(dev, { upsert: [newDev] })).status).toBe(200);
      const me = await (await app.request("/api/auth/me", { headers: { Cookie: dev } })).json();
      expect(me.user.role).toBe("developer");
    });
    it("shows active contact rows (isActive) to visitors and hides inactive ones", async () => {
      await db.insert(schema.records).values([
        rec("contact_info", "C1", { id: "C1", label: "WA", isActive: "Aktif" }, null, null),
        rec("contact_info", "C2", { id: "C2", label: "TikTok", isActive: "Nonaktif" }, null, null),
      ]);
      expect(ids(await get("contact_info"))).toEqual(["C1"]);
    });

    it("never lets a visitor set a registration's status, payment or score", async () => {
      await db.insert(schema.records).values(rec("psb_fee_config", "_doc", { mode: "global", globalAmount: "Rp 300.000", programFees: {} }, null, null));
      const res = await app.request("/api/collections/registrations/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: ORIGIN },
        body: JSON.stringify({ upsert: [{ id: "PSB-2026-XXXXXX", studentName: "X", status: "Lulus Seleksi", paymentStatus: "Lunas", testScore: 100 }], delete: [] }),
      });
      expect(res.status).toBe(200);
      const [row] = await db.select().from(schema.records).where(sql`${schema.records.collection} = 'registrations' and ${schema.records.id} = 'PSB-2026-XXXXXX'`);
      expect(row.data).toMatchObject({ status: "Baru Mendaftar", paymentStatus: "Belum Bayar", testScore: 0 });
    });

    it("puts every inventory item in a branch: own branch for branch staff, an explicit one for global admins", async () => {
      const cabang = await as("cabang@pesantren.id");
      expect((await sync("inventory", cabang, { upsert: [{ id: "INV1", name: "Kursi", quantity: 4 }] })).status).toBe(200);
      const [row] = await db.select().from(schema.records).where(sql`collection = 'inventory' and id = 'INV1'`);
      expect(row).toMatchObject({ branchKey: "Cabang 1", data: { branch: "Cabang 1" } });
      const admin = await as("admin@pesantren.id");
      const res = await sync("inventory", admin, { upsert: [{ id: "INV2", name: "Meja" }] });
      expect(res.status).toBe(403);
      expect((await res.json()).error).toMatch(/Pilih cabang/);
      expect((await sync("inventory", admin, { upsert: [{ id: "INV2", name: "Meja", branch: "Pusat" }] })).status).toBe(200);
    });

    it("links grades to subjects by id and keeps names in step when a subject or santri is renamed", async () => {
      await db.insert(schema.records).values([rec("subjects", "SBJ1", { id: "SBJ1", name: "Nahwu Shorof", code: "NHW" }, null, null)]);
      const admin = await as("admin@pesantren.id");
      expect((await sync("grades", admin, { upsert: [{ id: "GX", nis: "2024031", student: "Azzam", subject: "Nahwu", semester: "Ganjil 2025", score: 88, branch: "Pusat" }] })).status).toBe(200);
      const grade = async () => (await db.select().from(schema.records).where(sql`collection = 'grades' and id = 'GX'`))[0].data as Record<string, unknown>;
      expect(await grade()).toMatchObject({ subjectId: "SBJ1", subject: "Nahwu Shorof", semester: "Ganjil 2025/2026" });

      expect((await sync("subjects", admin, { upsert: [{ id: "SBJ1", name: "Nahwu & Shorof", code: "NHW" }] })).status).toBe(200);
      expect(await grade()).toMatchObject({ subjectId: "SBJ1", subject: "Nahwu & Shorof" });

      const [student] = await db.select().from(schema.records).where(sql`collection = 'students' and id = '2024031'`);
      expect((await sync("students", admin, { upsert: [{ ...(student.data as object), name: "Azzam Baru" }] })).status).toBe(200);
      expect(await grade()).toMatchObject({ student: "Azzam Baru" });
    });

    it("shows visitors only active testimonials", async () => {
      await db.insert(schema.records).values([
        rec("home-testimonials", "T1", { id: "T1", name: "A", status: "Aktif" }, null, null),
        rec("home-testimonials", "T2", { id: "T2", name: "B", status: "Nonaktif" }, null, null),
      ]);
      expect(ids(await get("home-testimonials"))).toEqual(["T1"]);
      expect(ids(await get("home-testimonials", await as("admin@pesantren.id")))).toEqual(["T1", "T2"]);
    });

    it("sends only the last 400 days of attendance to the screen", async () => {
      const old = new Date(Date.now() - 500 * 86_400_000).toISOString().slice(0, 10);
      const recent = new Date().toISOString().slice(0, 10);
      await db.insert(schema.records).values([
        rec("attendance", "AT-OLD", { id: "AT-OLD", nis: "2024031", date: old, status: "Hadir" }, "Pusat", "2024031"),
        rec("attendance", "AT-NEW", { id: "AT-NEW", nis: "2024031", date: recent, status: "Hadir" }, "Pusat", "2024031"),
      ]);
      expect(ids(await get("attendance", await as("admin@pesantren.id")))).toEqual(["AT-NEW"]);
    });

    describe("payments", () => {
      const post = (path: string, body: unknown, cookie?: string, headers: Record<string, string> = {}) =>
        app.request(`/api/payments${path}`, {
          method: "POST",
          headers: { ...(cookie ? { Cookie: cookie } : {}), "Content-Type": "application/json", Origin: ORIGIN, ...headers },
          body: typeof body === "string" ? body : JSON.stringify(body),
        });
      const record = async (collection: string, id: string) =>
        (await db.select().from(schema.records).where(sql`${schema.records.collection} = ${collection} and ${schema.records.id} = ${id}`))[0]?.data as Record<string, unknown> | undefined;

      beforeEach(async () => {
        await db.insert(schema.records).values([
          rec("psb_fee_config", "_doc", { mode: "global", globalAmount: "Rp 300.000", programFees: {} }, null, null),
          rec("registrations", "PSB-1", { id: "PSB-1", studentName: "Calon", program: "Tahfidz", guardianName: "Bapak", guardianPhone: "0812-1111", paymentStatus: "Belum Bayar" }, null, null),
          rec("bills", "PB1", { id: "PB1", nis: "2024031", student: "Azzam", category: "SPP", period: "2026-03", total: "750000", status: "Belum Bayar" }, "Pusat", "2024031"),
          rec("bills", "PB2", { id: "PB2", nis: "2024099", student: "Lain", category: "SPP", period: "2026-03", total: "750000", status: "Belum Bayar" }, "Pusat", "2024099"),
        ]);
      });

      it("lists only channels the gateway supports and the committee enabled", async () => {
        const res = await app.request("/api/payments/config");
        const body = await res.json();
        expect(body).toMatchObject({ provider: "sandbox", sandbox: true });
        expect(body.channels.map((c: { code: string }) => c.code)).toEqual(expect.arrayContaining(["va_bca", "qris", "transfer_manual"]));
      });

      it("finds an unpaid registration only with the guardian's phone number", async () => {
        const wrong = await post("/registration-lookup", { referenceId: "PSB-1", verify: "0812-0000" });
        expect(wrong.status).toBe(404);
        const res = await post("/registration-lookup", { referenceId: "psb-1", verify: "08121111" });
        expect(res.status).toBe(200);
        expect((await res.json()).registration).toMatchObject({ id: "PSB-1", studentName: "Calon", paymentStatus: "Belum Bayar", fee: 300000 });
      });

      it("charges a registration fee computed on the server and settles it through a signed webhook", async () => {
        expect((await post("/intents", { purpose: "registration", referenceId: "PSB-1", method: "va_bca" })).status).toBe(404);
        const created = await post("/intents", { purpose: "registration", referenceId: "PSB-1", method: "va_bca", verify: "08121111" });
        expect(created.status).toBe(200);
        const { intent } = await created.json();
        expect(intent).toMatchObject({ base: 300000, status: "pending", channelType: "va" });
        expect(intent.total).toBe(intent.base + intent.fee);
        expect(intent.instructions.vaNumber).toMatch(/^39358\d{11}$/);
        // Asking again for the same channel returns the same open payment.
        const again = await (await post("/intents", { purpose: "registration", referenceId: "PSB-1", method: "va_bca", verify: "08121111" })).json();
        expect(again.intent.id).toBe(intent.id);

        const paid = await (await post(`/intents/${intent.id}/simulate`, { result: "paid" })).json();
        expect(paid.intent.status).toBe("paid");
        expect(await record("registrations", "PSB-1")).toMatchObject({ paymentStatus: "Lunas", paymentOrderId: intent.orderId });
        expect(await record("payments", intent.orderId)).toMatchObject({ status: "Sukses", base: 300000, method: "VA BCA" });
        expect((await post("/intents", { purpose: "registration", referenceId: "PSB-1", method: "qris", verify: "08121111" })).status).toBe(409);
      });

      it("rejects forged webhooks, ignores replays and short payments", async () => {
        const { intent } = await (await post("/intents", { purpose: "registration", referenceId: "PSB-1", method: "qris", verify: "08121111" })).json();
        const event = (id: string, amount: number) => JSON.stringify({ event_id: id, order_id: intent.orderId, status: "paid", amount });
        const send = (raw: string, signature: string) => post("/webhooks/sandbox", raw, undefined, { "x-sandbox-signature": signature });

        expect((await send(event("e1", intent.total), "0".repeat(64))).status).toBe(403);
        const short = event("e2", intent.total - 1);
        expect((await send(short, signSandbox(short, "sandbox-dev-secret"))).status).toBe(200);
        expect((await (await app.request(`/api/payments/intents/${intent.id}`)).json()).intent.status).toBe("pending");

        const ok = event("e3", intent.total);
        expect((await send(ok, signSandbox(ok, "sandbox-dev-secret"))).status).toBe(200);
        expect((await send(ok, signSandbox(ok, "sandbox-dev-secret"))).status).toBe(200); // replay
        const events = await db.select().from(schema.paymentEvents);
        expect(events.map((e) => e.eventId).sort()).toEqual(["e2", "e3"]);
        expect((await (await app.request(`/api/payments/intents/${intent.id}`)).json()).intent.status).toBe("paid");
      });

      it("lets a wali pay only their own santri's bills, and a treasurer verify manual transfers", async () => {
        const wali = await as("wali@example.com", "family");
        expect((await post("/intents", { purpose: "bill", referenceId: "PB1", method: "va_bni" })).status).toBe(403);
        expect((await post("/intents", { purpose: "bill", referenceId: "PB2", method: "va_bni" }, wali)).status).toBe(404);

        const { intent } = await (await post("/intents", { purpose: "bill", referenceId: "PB1", method: "transfer_manual" }, wali)).json();
        expect(intent).toMatchObject({ base: 750000, fee: 0, total: 750000 });
        expect(intent.instructions.accounts.length).toBeGreaterThan(0);
        expect((await post(`/intents/${intent.id}/simulate`, { result: "paid" })).status).toBe(400);
        expect((await (await post(`/intents/${intent.id}/confirm`, {})).json()).intent.status).toBe("review");

        expect((await post(`/intents/${intent.id}/verify`, { approve: true }, wali)).status).toBe(403);
        const treasurer = await as("bendahara@pesantren.id");
        const queue = await (await app.request("/api/payments/intents?status=review", { headers: { Cookie: treasurer } })).json();
        expect(queue.intents.map((i: { id: string }) => i.id)).toEqual([intent.id]);
        expect((await (await post(`/intents/${intent.id}/verify`, { approve: true }, treasurer)).json()).intent.status).toBe("paid");
        expect(await record("bills", "PB1")).toMatchObject({ status: "Lunas" });
      });

      it("credits a savings deposit and a pocket top-up only once the payment is confirmed", async () => {
        // The pocket account of 2024031 (balance 50.000) comes from the shared fixtures.
        await db.insert(schema.records).values(rec("savings", "S-1", { id: "S-1", name: "Azzam", nis: "2024031", balance: 100000, transactions: [] }, "Pusat", "2024031"));
        const wali = await as("wali@example.com", "family");
        const treasurer = await as("bendahara@pesantren.id");

        // Only the santri's own family, within the limits.
        expect((await post("/intents", { purpose: "savings", referenceId: "2024031", method: "va_bca", amount: 50000 })).status).toBe(403);
        expect((await post("/intents", { purpose: "savings", referenceId: "2024031", method: "va_bca", amount: 50000 }, treasurer)).status).toBe(404);
        expect((await post("/intents", { purpose: "savings", referenceId: "2024099", method: "va_bca", amount: 50000 }, wali)).status).toBe(404);
        expect((await post("/intents", { purpose: "savings", referenceId: "2024031", method: "va_bca", amount: 5000 }, wali)).status).toBe(422);
        expect((await post("/intents", { purpose: "savings", referenceId: "2024031", method: "va_bca" }, wali)).status).toBe(422);

        const { intent } = await (await post("/intents", { purpose: "savings", referenceId: "2024031", method: "va_bca", amount: 150000 }, wali)).json();
        expect(intent).toMatchObject({ purpose: "savings", base: 150000, status: "pending" });
        expect(intent.orderId).toMatch(/^TAB-/);
        expect(await record("savings", "S-1")).toMatchObject({ balance: 100000, transactions: [] });
        await post(`/intents/${intent.id}/simulate`, { result: "paid" });
        await post(`/intents/${intent.id}/simulate`, { result: "paid" }); // a repeated notification must not credit twice
        const savings = await record("savings", "S-1");
        expect(savings).toMatchObject({ balance: 250000 });
        expect(savings?.transactions).toEqual([expect.objectContaining({ id: intent.orderId, type: "deposit", amount: 150000 })]);
        expect(await record("payments", intent.orderId)).toMatchObject({ status: "Sukses", purpose: "savings", nis: "2024031" });

        const topUp = (await (await post("/intents", { purpose: "pocket_topup", referenceId: "2024031", method: "transfer_manual", amount: 30000 }, wali)).json()).intent;
        expect(topUp.orderId).toMatch(/^SAKU-/);
        await post(`/intents/${topUp.id}/confirm`, {});
        expect(await record("pocket_accounts", "2024031")).toMatchObject({ balance: 50000 });
        await post(`/intents/${topUp.id}/verify`, { approve: true }, treasurer);
        expect(await record("pocket_accounts", "2024031")).toMatchObject({ balance: 80000, dailyLimit: 20000 });
        expect(await record("pocket_txs", topUp.orderId)).toMatchObject({ type: "Top Up", amount: 30000, nis: "2024031", status: "Berhasil" });
      });

      it("refuses a deposit when the santri has no savings account", async () => {
        const wali = await as("wali@example.com", "family");
        const res = await post("/intents", { purpose: "savings", referenceId: "2024031", method: "va_bca", amount: 50000 }, wali);
        expect(res.status).toBe(409);
      });

      it("expires unpaid charges and switches channel by cancelling the open one", async () => {
        const first = (await (await post("/intents", { purpose: "registration", referenceId: "PSB-1", method: "va_bca", verify: "08121111" })).json()).intent;
        const second = (await (await post("/intents", { purpose: "registration", referenceId: "PSB-1", method: "qris", verify: "08121111" })).json()).intent;
        expect(second.id).not.toBe(first.id);
        expect((await (await app.request(`/api/payments/intents/${first.id}`)).json()).intent.status).toBe("cancelled");
        await db.execute(sql`update payment_intents set expires_at = now() - interval '1 minute' where id = ${second.id}`);
        expect((await (await app.request(`/api/payments/intents/${second.id}`)).json()).intent.status).toBe("expired");
      });
    });
  });

  // ─── Backup (/api/backup) ───
  describe("backup", () => {
    const rec = (collection: string, id: string, data: Record<string, unknown>, extra: Partial<typeof schema.records.$inferInsert> = {}) =>
      ({ collection, id, data: { id, ...data }, ...extra });
    const send = (path: string, body: unknown, cookie: string) =>
      app.request(`/api/backup${path}`, { method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify(body) });
    const rows = async (collection: string) =>
      (await db.select().from(schema.records).where(sql`${schema.records.collection} = ${collection}`)).map((r) => r.id).sort();
    const admin = async () => cookieOf(await login("admin@pesantren.id", PASSWORD, "staff"));
    const exportBackup = async (cookie: string) => {
      const res = await app.request("/api/backup/export", { headers: { Cookie: cookie } });
      expect(res.status).toBe(200);
      return res.json();
    };

    beforeEach(async () => {
      await db.insert(schema.records).values([
        rec("students", "2024031", { nis: "2024031", name: "Azzam" }, { nis: "2024031", branchKey: "Pusat" }),
        rec("students", "2024032", { nis: "2024032", name: "Bilal" }, { nis: "2024032", branchKey: "Cabang 1" }),
        rec("grades", "G1", { student: "Azzam", score: 90 }, { nis: "2024031", branchKey: "Pusat" }),
        rec("site_profile", "_doc", { name: "Al-Hikmah" }),
        rec("audit_log", "AUD-OLD", { summary: "older entry" }),
      ]);
    });

    it("is only for staff with backup.manage", async () => {
      expect((await app.request("/api/backup/export")).status).toBe(401);
      const treasurer = cookieOf(await login("bendahara@pesantren.id", PASSWORD, "staff"));
      expect((await app.request("/api/backup/export", { headers: { Cookie: treasurer } })).status).toBe(403);
      expect((await send("/restore", { backup: {}, dryRun: true }, treasurer)).status).toBe(403);
    });

    it("exports every module from the database, whatever the browser has loaded, and logs the run", async () => {
      const file = await exportBackup(await admin());
      expect(file).toMatchObject({ app: "al-hikmah", version: 3, manifest: { records: { students: 2, grades: 1, site_profile: 1, audit_log: 1 }, totalRecords: 5, branches: 2 } });
      expect(file.checksum).toMatch(/^[a-f0-9]{64}$/);
      expect(JSON.stringify(file)).not.toMatch(/password/i);
      expect(await rows("backup_runs")).toHaveLength(1);
      expect(await rows("audit_log")).toHaveLength(2);
    });

    it("restores the exact contents, keeps the audit log and records the restore", async () => {
      const cookie = await admin();
      const file = await exportBackup(cookie);
      // Things change after the backup was made.
      await db.execute(sql`delete from records where collection = 'students' and id = '2024032'`);
      await db.insert(schema.records).values([rec("students", "2024099", { nis: "2024099", name: "Baru" }), rec("inventory", "INV1", { name: "Kursi" })]);

      const preview = await (await send("/restore", { backup: file, dryRun: true }, cookie)).json();
      expect(preview.summary.modules).toEqual(expect.arrayContaining([
        { collection: "inventory", current: 1, backup: 0, kept: false },
        expect.objectContaining({ collection: "audit_log", kept: true }),
      ]));
      expect(await rows("students")).toEqual(["2024031", "2024099"]); // dry run wrote nothing

      const res = await send("/restore", { backup: file }, cookie);
      expect(res.status).toBe(200);
      expect(await rows("students")).toEqual(["2024031", "2024032"]);
      expect(await rows("inventory")).toEqual([]);
      const [student] = await db.select().from(schema.records).where(sql`collection = 'students' and id = '2024032'`);
      expect(student).toMatchObject({ branchKey: "Cabang 1", nis: "2024032", data: { name: "Bilal" } });
      const auditRows = await db.select().from(schema.records).where(sql`collection = 'audit_log'`);
      expect(auditRows.map((r) => r.id)).toContain("AUD-OLD");
      expect(auditRows.some((r) => (r.data as { action?: string }).action === "restore")).toBe(true);
    });

    it("refuses tampered, incomplete and old browser backups without changing anything", async () => {
      const cookie = await admin();
      const file = await exportBackup(cookie);
      const before = await rows("students");

      const tampered = structuredClone(file);
      tampered.data.records = tampered.data.records.filter((r: { collection: string }) => r.collection !== "students");
      const r1 = await send("/restore", { backup: tampered }, cookie);
      expect(r1.status).toBe(422);
      expect((await r1.json()).error).toMatch(/Checksum/);

      const old = await send("/restore", { backup: { app: "al-hikmah", version: 1, createdAt: "2026-01-01", stores: { students: [] } } }, cookie);
      expect(old.status).toBe(422);
      expect((await old.json()).error).toMatch(/versi lama/);

      expect((await send("/restore", { backup: { app: "other" } }, cookie)).status).toBe(422);
      expect(await rows("students")).toEqual(before);
    });
  });

  // ─── Files, canteen cashier, stored backups ───
  describe("files, cashier and stored backups", () => {
    const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4c90000000049454e44ae426082", "hex");
    const send = (path: string, body: unknown, cookie?: string) =>
      app.request(`/api${path}`, { method: "POST", headers: { ...(cookie ? { Cookie: cookie } : {}), "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify(body) });
    const as = async (identifier: string, portal: "staff" | "family" = "staff") => cookieOf(await login(identifier, PASSWORD, portal));
    const dataUrl = (mime: string, bytes: Buffer) => `data:${mime};base64,${bytes.toString("base64")}`;

    it("stores uploaded images and templates and serves them by link; checks the real file type", async () => {
      const admin = await as("admin@pesantren.id");
      const up = await send("/files", { dataUrl: dataUrl("image/png", PNG) }, admin);
      expect(up.status).toBe(201);
      const { url } = await up.json();
      expect(url).toMatch(/^\/api\/files\/[0-9a-f-]{36}$/);
      const got = await app.request(url);
      expect(got.status).toBe(200);
      expect(got.headers.get("content-type")).toBe("image/png");
      expect(Buffer.from(await got.arrayBuffer()).equals(PNG)).toBe(true);

      const pdf = await send("/files", { dataUrl: dataUrl("application/pdf", Buffer.from("%PDF-1.4\n%test\n")) }, admin);
      expect(pdf.status).toBe(201);
      expect((await app.request((await pdf.json()).url)).headers.get("content-type")).toBe("application/pdf");

      // A script labelled as an image, and a ZIP that was not declared as a Word file, are refused.
      expect((await send("/files", { dataUrl: dataUrl("image/png", Buffer.from("<script>alert(1)</script>")) }, admin)).status).toBe(415);
      expect((await send("/files", { dataUrl: dataUrl("application/zip", Buffer.from("504b03040a000000", "hex")) }, admin)).status).toBe(415);
      // Family accounts and visitors cannot upload.
      expect((await send("/files", { dataUrl: dataUrl("image/png", PNG) }, await as("wali@example.com", "family"))).status).toBe(403);
      expect((await send("/files", { dataUrl: dataUrl("image/png", PNG) })).status).toBe(401);
      expect((await app.request("/api/files/00000000-0000-0000-0000-000000000000")).status).toBe(404);
    });

    describe("canteen cashier", () => {
      beforeEach(async () => {
        await db.insert(schema.records).values({
          collection: "pocket_accounts",
          id: "2024031",
          data: { nis: "2024031", student: "Azzam", branch: "Pusat", qrToken: "ALH-PM-TEST", cardNumber: "6011 0000 1111", balance: 50_000, dailyLimit: 30_000, perTransactionLimit: 20_000, status: "Aktif" },
          branchKey: "Pusat",
          nis: "2024031",
        });
      });
      const charge = (cookie: string, token: string, amount: number) => send("/pocket/charge", { token, amount, merchant: "Kantin Utama" }, cookie);
      const balance = async () => ((await db.select().from(schema.records).where(sql`collection = 'pocket_accounts'`))[0].data as { balance: number }).balance;

      it("charges on the server and enforces the per-transaction and daily limits", async () => {
        const admin = await as("admin@pesantren.id");
        const ok = await charge(admin, "6011 0000 1111", 15_000);
        expect(ok.status).toBe(200);
        expect(await ok.json()).toMatchObject({ ok: true, balance: 35_000, remainingToday: 15_000 });
        expect(await balance()).toBe(35_000);

        expect(await (await charge(admin, "ALH-PM-TEST", 25_000)).json()).toMatchObject({ ok: false, reason: "Melebihi batas per transaksi" });
        expect(await (await charge(admin, "2024031", 20_000)).json()).toMatchObject({ ok: false, reason: "Melebihi batas harian" });
        expect(await balance()).toBe(35_000);
        const txs = await db.select().from(schema.records).where(sql`collection = 'pocket_txs'`);
        expect(txs.map((t) => (t.data as { status: string }).status).sort()).toEqual(["Berhasil", "Ditolak", "Ditolak"]);
        expect(txs.every((t) => t.nis === "2024031" && t.branchKey === "Pusat")).toBe(true);
      });

      it("refuses unknown cards, other branches and people without the permission", async () => {
        expect((await charge(await as("admin@pesantren.id"), "NOPE", 1000)).status).toBe(404);
        expect((await charge(await as("cabang@pesantren.id"), "ALH-PM-TEST", 1000)).status).toBe(403);
        expect((await charge(await as("wali@example.com", "family"), "ALH-PM-TEST", 1000)).status).toBe(403);
      });
      it("tops up cash on the server and never lets a page overwrite the balance", async () => {
        const admin = await as("admin@pesantren.id");
        const res = await send("/pocket/topup", { nis: "2024031", amount: 10_000 }, admin);
        expect(await res.json()).toMatchObject({ ok: true, before: 50_000, balance: 60_000 });
        // A page saving card limits with an old copy of the account keeps the stored balance.
        const sync = await send("/collections/pocket_accounts/sync", { upsert: [{ nis: "2024031", balance: 999, dailyLimit: 40_000, status: "Aktif" }], delete: [] }, admin);
        expect(sync.status).toBe(200);
        const [row] = await db.select().from(schema.records).where(sql`collection = 'pocket_accounts'`);
        expect(row.data).toMatchObject({ balance: 60_000, dailyLimit: 40_000 });
      });
    });

    describe("savings withdrawal", () => {
      beforeEach(async () => {
        await db.insert(schema.records).values({
          collection: "savings",
          id: "S1",
          data: { id: "S1", nis: "2024031", name: "Azzam", branch: "Pusat", balance: 100_000, transactions: [{ id: "T-1", date: "2026-01-01", description: "Setoran", type: "deposit", amount: 100_000 }] },
          branchKey: "Pusat",
          nis: "2024031",
        });
      });

      it("withdraws on the server, refuses overdrafts and keeps deposits made meanwhile", async () => {
        const admin = await as("admin@pesantren.id");
        // An online deposit lands after the admin opened the page.
        await db.execute(sql`update records set data = jsonb_set(jsonb_set(data, '{balance}', '150000'), '{transactions}', '[{"id":"TAB-X","type":"deposit","amount":50000,"date":"2026-01-02","description":"online"}]'::jsonb || (data->'transactions')) where collection = 'savings'`);
        const ok = await send("/savings/withdraw", { nis: "2024031", amount: 30_000, description: "Jajan" }, admin);
        expect(ok.status).toBe(200);
        const body = await ok.json();
        expect(body.account.balance).toBe(120_000);
        expect(body.account.transactions.map((t: { id: string }) => t.id)).toEqual([body.transaction.id, "TAB-X", "T-1"]);
        expect((await send("/savings/withdraw", { nis: "2024031", amount: 500_000, description: "x" }, admin)).status).toBe(409);
        expect((await send("/savings/withdraw", { nis: "2024031", amount: 1000, description: "x" }, await as("cabang@pesantren.id"))).status).toBe(403);
        // A stale page save cannot roll the balance or the history back.
        await send("/collections/savings/sync", { upsert: [{ id: "S1", nis: "2024031", name: "Azzam", branch: "Pusat", balance: 100_000, transactions: [] }], delete: [] }, admin);
        const [row] = await db.select().from(schema.records).where(sql`collection = 'savings'`);
        expect((row.data as { balance: number; transactions: unknown[] }).balance).toBe(120_000);
        expect((row.data as { transactions: unknown[] }).transactions).toHaveLength(3);
      });
    });

    describe("stored backups", () => {
      it("keeps uploaded files in backups and puts them back on restore", async () => {
        const admin = await as("admin@pesantren.id");
        const { url } = await (await send("/files", { dataUrl: dataUrl("image/png", PNG) }, admin)).json();
        const file = await (await app.request("/api/backup/export", { headers: { Cookie: admin } })).json();
        expect(file.manifest.files).toBe(1);
        await db.delete(schema.files);
        expect((await send("/backup/restore", { backup: file }, admin)).status).toBe(200);
        expect((await app.request(url)).status).toBe(200);
      });

      it("writes the automatic backup once a day, encrypted, and lets admins download it again", async () => {
        const { tick } = await import("./backup-schedule");
        await db.insert(schema.records).values({ collection: "backup_config", id: "_doc", data: { enabled: true, time: "00:00", retentionDays: 30, encrypt: true } });
        const first = await tick(db as never, storage);
        expect(first).toMatchObject({ ok: true });
        expect(await tick(db as never, storage)).toBeNull(); // already ran today
        const name = (first as { name: string }).name;
        expect(name).toMatch(/\.json\.gz\.enc$/);
        const raw = await readFile(join(storage.dir, name));
        expect(raw.includes(Buffer.from("al-hikmah"))).toBe(false); // encrypted on disk

        const admin = await as("admin@pesantren.id");
        const dl = await app.request(`/api/backup/stored/${name}`, { headers: { Cookie: admin } });
        expect(dl.status).toBe(200);
        const backup = await dl.json();
        expect(backup).toMatchObject({ app: "al-hikmah", version: 3 });
        expect((await send("/backup/restore", { backup, dryRun: true }, admin)).status).toBe(200);
        const runs = await db.select().from(schema.records).where(sql`collection = 'backup_runs'`);
        expect(runs.map((r) => (r.data as { kind: string }).kind)).toEqual(["Otomatis"]);
        expect((await app.request(`/api/backup/stored/..%2F.env`, { headers: { Cookie: admin } })).status).toBe(404);
      });

      it("records a failed run when encryption is on but no key is set", async () => {
        const { runStoredBackup } = await import("./backup-schedule");
        const r = await runStoredBackup(db as never, { dir: storage.dir, encryptionKey: "" }, { kind: "Otomatis" });
        expect(r).toMatchObject({ ok: false });
        const [run] = await db.select().from(schema.records).where(sql`collection = 'backup_runs'`);
        expect(run.data).toMatchObject({ status: "Gagal", note: expect.stringMatching(/BACKUP_ENCRYPTION_KEY/) });
      });
    });
  });

  describe("admissions", () => {
    const send = (path: string, body: unknown, cookie?: string) =>
      app.request(`/api${path}`, { method: "POST", headers: { ...(cookie ? { Cookie: cookie } : {}), "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify(body) });
    const as = async (identifier: string, portal: "staff" | "family" = "staff") => cookieOf(await login(identifier, PASSWORD, portal));
    const record = async (collection: string, id: string) =>
      (await db.select().from(schema.records).where(sql`collection = ${collection} and id = ${id}`))[0]?.data as Record<string, unknown> | undefined;
    const reg = (id: string, over: Record<string, unknown> = {}) => ({
      collection: "registrations", id, branchKey: null, nis: null, position: 0,
      data: { id, studentName: "Ahmad Fathir", program: "Tahfidz", programId: "P1", wave: "Gelombang 1", guardianName: "H. Rahman", guardianPhone: "0812-3456-7890",
        guardianEmail: "rahman@email.com", gender: "L", status: "Menunggu Tes", registeredAt: "2026-01-15", birthDate: "2014-03-12", address: "Bekasi", ...over },
    });
    const accept = (id: string, cookie: string, body: Record<string, unknown> = {}) => send(`/admissions/${id}/accept`, { className: "VII-A", room: "Asrama 1 - K.01", branch: "Pusat", ...body }, cookie);
    const passwordsIn = (body: string) => [...body.matchAll(/Kata sandi: (\S+)/g)].map((m) => m[1]);

    beforeEach(async () => {
      await db.insert(schema.records).values([
        reg("PSB-1"),
        reg("PSB-2", { studentName: "Aisyah Rahman", birthDate: "2016-05-01" }), // sibling: same guardian phone
        reg("PSB-3", { studentName: "Ahmad Fathir" }), // same child entered twice
        { collection: "programs", id: "P1", data: { id: "P1", title: "Tahfidz Al-Qur'an" }, branchKey: null, nis: null, position: 0 },
        { collection: "site_branding", id: "site_branding", data: { institutionName: "Pesantren Uji" }, branchKey: null, nis: null, position: 0 },
      ]);
    });

    it("accepts a registrant once: santri, guardian, two logins, a VA and a WhatsApp message", async () => {
      const admin = await as("admin@pesantren.id");
      const res = await accept("PSB-1", admin);
      expect(res.status).toBe(200);
      const out = await res.json();
      expect(out).toMatchObject({ nis: "20260001", studentLogin: "20260001", guardianLogin: "081234567890", siblingOf: null, va: { bankName: "BSI", vaNumber: "9347000020260001" } });
      expect(out.outbox).toMatchObject({ to: "6281234567890", status: "Menunggu" });
      expect(out.outbox.body).toContain("Pesantren Uji");
      expect(out.outbox.body).toContain("Tahfidz Al-Qur'an");

      expect(await record("students", "20260001")).toMatchObject({ name: "Ahmad Fathir", class: "VII-A", room: "Asrama 1 - K.01", academicYear: "2026/2027", status: "Aktif", program: "P1", registrationId: "PSB-1" });
      expect(await record("guardians", "WL-20260001")).toMatchObject({ childrenNis: ["20260001"], phone: "0812-3456-7890" });
      expect(await record("virtual_accounts", "20260001")).toMatchObject({ vaNumber: "9347000020260001", credit: 0 });
      expect(await record("registrations", "PSB-1")).toMatchObject({ status: "Lulus Seleksi", acceptance: { nis: "20260001", guardianLogin: "081234567890" } });
      const accounts = await db.select().from(schema.users).where(eq(schema.users.studentNis, "20260001"));
      expect(accounts.map((a) => [a.role, a.mustChangePassword]).sort()).toEqual([["guardian", true], ["student", true]]);

      // A second click, or a second admin, is refused and creates nothing.
      const again = await accept("PSB-1", admin);
      expect(again.status).toBe(409);
      expect((await db.select().from(schema.users).where(eq(schema.users.studentNis, "20260001")))).toHaveLength(2);
      // The same child registered twice (same name and birth date) is refused too.
      const twin = await accept("PSB-3", admin);
      expect(twin.status).toBe(409);
      expect((await twin.json()).error).toMatch(/20260001/);
    });

    it("links a sibling to the same guardian record and gives the guardian a second login", async () => {
      const admin = await as("admin@pesantren.id");
      await accept("PSB-1", admin);
      const res = await accept("PSB-2", admin, { className: "VII-B" });
      expect(res.status).toBe(200);
      const out = await res.json();
      expect(out).toMatchObject({ nis: "20260002", guardianLogin: "w20260002", siblingOf: "Ahmad Fathir" });
      expect(await record("guardians", "WL-20260001")).toMatchObject({ childrenNis: ["20260001", "20260002"], children: "Ahmad Fathir, Aisyah Rahman" });
      expect(await record("guardians", "WL-20260002")).toBeUndefined();
    });

    it("makes a separate guardian when the committee says a shared phone belongs to someone else", async () => {
      const admin = await as("admin@pesantren.id");
      await accept("PSB-1", admin);
      const out = await (await accept("PSB-2", admin, { className: "VII-B", guardian: "new" })).json();
      expect(out).toMatchObject({ nis: "20260002", siblingOf: null });
      expect(await record("guardians", "WL-20260001")).toMatchObject({ childrenNis: ["20260001"] });
      expect(await record("guardians", "WL-20260002")).toMatchObject({ childrenNis: ["20260002"] });
    });

    it("temporary passwords work once, then must be changed before anything else", async () => {
      const admin = await as("admin@pesantren.id");
      const out = await (await accept("PSB-1", admin)).json();
      const [guardianPw, studentPw] = passwordsIn(out.outbox.body);
      expect(guardianPw).toHaveLength(10);
      const res = await login("081234567890", guardianPw, "family");
      expect(res.status).toBe(200);
      expect((await res.json()).user).toMatchObject({ role: "guardian", studentId: "20260001", mustChangePassword: true });
      const cookie = cookieOf(res);
      expect((await app.request("/api/branches", { headers: { Cookie: cookie } })).status).toBe(403);
      expect((await send("/auth/password", { current: "wrong-password", next: "WaliBaru#2026" }, cookie)).status).toBe(403);
      const changed = await send("/auth/password", { current: guardianPw, next: "WaliBaru#2026" }, cookie);
      expect(changed.status).toBe(200);
      expect((await changed.json()).user.mustChangePassword).toBeUndefined();
      expect((await app.request("/api/branches", { headers: { Cookie: cookie } })).status).toBe(200);
      expect((await login("20260001", studentPw, "family")).status).toBe(200);
    });

    it("blanks passwords once a message is sent; resending issues new ones", async () => {
      const admin = await as("admin@pesantren.id");
      const out = await (await accept("PSB-1", admin)).json();
      const [oldPw] = passwordsIn(out.outbox.body);
      const sent = await send(`/admissions/outbox/${out.outbox.id}/sent`, {}, admin);
      expect(sent.status).toBe(200);
      const stored = await record("wa_outbox", out.outbox.id);
      expect(stored).toMatchObject({ status: "Terkirim", sentBy: "Admin" });
      expect(JSON.stringify(stored)).not.toContain(oldPw);

      const re = await send(`/admissions/outbox/${out.outbox.id}/resend`, {}, admin);
      expect(re.status).toBe(200);
      const [newPw] = passwordsIn((await re.json()).outbox.body);
      expect(newPw).not.toBe(oldPw);
      expect((await login("081234567890", oldPw, "family")).status).toBe(401);
      expect((await login("081234567890", newPw, "family")).status).toBe(200);
    });

    it("only registration managers accept; the outbox and VAs cannot be edited from a page", async () => {
      expect((await accept("PSB-1", await as("bendahara@pesantren.id"))).status).toBe(403);
      expect((await accept("PSB-1", await as("cabang@pesantren.id"), { branch: "Cabang 1" })).status).toBe(403);
      const admin = await as("admin@pesantren.id");
      await accept("PSB-1", admin);
      const sync = (key: string, body: unknown) =>
        app.request(`/api/collections/${key}/sync`, { method: "POST", headers: { Cookie: admin, "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify(body) });
      expect((await sync("virtual_accounts", { upsert: [{ nis: "20260001", vaNumber: "1" }], delete: [] })).status).toBe(403);
      expect((await sync("wa_outbox", { upsert: [], delete: ["x"] })).status).toBe(403);
      // A page saving the registration cannot change or remove its acceptance stamp.
      const r = await record("registrations", "PSB-1");
      await sync("registrations", { upsert: [{ ...r, acceptance: null, notes: "x" }], delete: [] });
      expect(await record("registrations", "PSB-1")).toMatchObject({ notes: "x", acceptance: { nis: "20260001" } });
    });

    it("gives existing active santri a VA once, only for the treasurer's permission", async () => {
      const student = (nis: string, status: string, branchKey = "Pusat") => ({ collection: "students", id: nis, branchKey, nis, position: 0, data: { id: nis, nis, name: `Santri ${nis}`, status } });
      await db.insert(schema.records).values([student("2024901", "Aktif"), student("2024902", "Alumni"), student("2024903", "Aktif", "Cabang 1")]);
      expect((await send("/admissions/va/backfill", {}, await as("cabang@pesantren.id"))).status).toBe(403);
      const admin = await as("admin@pesantren.id");
      expect(await (await send("/admissions/va/backfill", {}, admin)).json()).toEqual({ created: 2 });
      expect(await record("virtual_accounts", "2024901")).toMatchObject({ vaNumber: "9347000002024901", credit: 0 });
      expect(await record("virtual_accounts", "2024902")).toBeUndefined();
      expect(await (await send("/admissions/va/backfill", {}, admin)).json()).toEqual({ created: 0 });
    });

    it("a VA transfer pays the oldest whole bills, keeps the rest as credit, and is applied once", async () => {
      const admin = await as("admin@pesantren.id");
      await accept("PSB-1", admin);
      const bill = (id: string, due: string, total: number) => ({ collection: "bills", id, branchKey: "Pusat", nis: "20260001", position: 0, data: { id, nis: "20260001", total, status: "Belum Bayar", dueDate: due, category: "SPP" } });
      await db.insert(schema.records).values([bill("B-JUL", "2026-07-10", 500000), bill("B-AUG", "2026-08-10", 500000), bill("B-SEP", "2026-09-10", 500000)]);
      const res = await send("/admissions/va/20260001/simulate", { amount: 1200000 }, admin);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ paidBills: [{ id: "B-JUL" }, { id: "B-AUG" }], credit: 200000 });
      expect(await record("bills", "B-SEP")).toMatchObject({ status: "Belum Bayar" });
      // The 200.000 credit plus 300.000 more pays September.
      expect(await (await send("/admissions/va/20260001/simulate", { amount: 300000 }, admin)).json()).toMatchObject({ paidBills: [{ id: "B-SEP" }], credit: 0 });
      const { applyFixedVaPayment } = await import("./payments/fixed-va");
      const first = await db.transaction((tx) => applyFixedVaPayment(tx, { nis: "20260001", amount: 100000, reference: "GW-1" }));
      const repeat = await db.transaction((tx) => applyFixedVaPayment(tx, { nis: "20260001", amount: 100000, reference: "GW-1" }));
      expect([first?.duplicate, repeat?.duplicate]).toEqual([false, true]);
      expect(await record("virtual_accounts", "20260001")).toMatchObject({ credit: 100000 });
      expect((await send("/admissions/va/20260001/simulate", { amount: 1 }, await as("wali@example.com", "family"))).status).toBe(403);
    });
  });
});
