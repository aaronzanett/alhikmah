import { randomUUID } from "node:crypto";
import { Hono, type Context } from "hono";
import { getCookie } from "hono/cookie";
import { z } from "zod";
import { PAYMENT_PURPOSES, PAYMENT_STATUSES, type PaymentStatus } from "../../src/lib/payments/channels";
import { GLOBAL_ROLES, hasAnyPermission, hasPermission, type User } from "../../src/types/auth";
import { readSession, requireAuth, SESSION_COOKIE, toPublicUser, type AuthEnv } from "../auth";
import { isProd } from "../env";
import { clientIp, RateLimiter } from "../net";
import { PaymentError, type PaymentProvider } from "./provider";
import { changeStatus, createIntent, lookupRegistration, getIntent, handleWebhook, listIntents, MANUAL_PROVIDER, paymentConfig, toView } from "./service";

/**
 * /api/payments
 *   GET  /config                     channels the payer can choose (public)
 *   POST /intents                    start a payment: registration fee, bill, savings deposit or pocket-money top-up
 *   GET  /intents/:id                current status + instructions (the id is an unguessable UUID)
 *   POST /intents/:id/cancel         give up / change method
 *   POST /intents/:id/confirm        manual transfer: "I have transferred"
 *   POST /intents/:id/verify         staff: accept or reject a manual transfer
 *   POST /intents/:id/simulate       sandbox only: pretend the gateway reported a result
 *   GET  /intents?status=review      staff: payments waiting for action
 *   POST /registration-lookup        continue an unpaid PSB fee later (registration no. + guardian phone)
 *   POST /webhooks/:provider         gateway notifications (no session, signature-checked)
 */

const createBody = z.object({
  purpose: z.enum(PAYMENT_PURPOSES),
  referenceId: z.string().trim().min(1).max(200),
  method: z.string().trim().min(1).max(50),
  verify: z.string().trim().max(50).optional(),
  amount: z.number().int().positive().optional(),
});
const verifyBody = z.object({ approve: z.boolean() });
const lookupBody = z.object({ referenceId: z.string().trim().min(1).max(200), verify: z.string().trim().min(1).max(50) });
const simulateBody = z.object({ result: z.enum(["paid", "failed", "expired"]) });

/** 20 anonymous attempts per caller every 10 minutes. */
const publicLimit = new RateLimiter(20, 10 * 60 * 1000);
const allow = (bucket: string) => publicLimit.hit(bucket);

/** Signed-in user, if any. An account that still has to replace its temporary password counts as signed out. */
async function optionalUser(c: Context<AuthEnv>): Promise<User | null> {
  const session = await readSession(c.var.db, getCookie(c, SESSION_COOKIE));
  return session && !session.user.mustChangePassword ? toPublicUser(session.user) : null;
}

const fail = (c: Context, e: unknown) => {
  if (e instanceof PaymentError) return c.json({ error: e.message }, e.status);
  throw e;
};

export function paymentRoutes(provider: PaymentProvider) {
  const app = new Hono<AuthEnv>();

  app.get("/config", async (c) => c.json(await paymentConfig(c.var.db, provider)));

  app.post("/intents", async (c) => {
    const parsed = createBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Data pembayaran tidak valid." }, 400);
    const user = await optionalUser(c);
    if (!user && !allow(`create:${clientIp(c)}`)) {
      return c.json({ error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." }, 429);
    }
    try {
      return c.json({ intent: await createIntent(c.var.db, provider, user, parsed.data) });
    } catch (e) {
      return fail(c, e);
    }
  });

  // Lets a guardian come back to an unpaid registration fee. Answers the same "not found" for a wrong number or
  // phone, so it can't be used to discover registrations.
  app.post("/registration-lookup", async (c) => {
    const parsed = lookupBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Isi nomor pendaftaran dan nomor HP wali." }, 400);
    if (!allow(`lookup:${clientIp(c)}`)) {
      return c.json({ error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." }, 429);
    }
    try {
      return c.json({ registration: await lookupRegistration(c.var.db, parsed.data.referenceId, parsed.data.verify) });
    } catch (e) {
      return fail(c, e);
    }
  });

  app.get("/intents", requireAuth, async (c) => {
    const user = c.var.user;
    if (!hasAnyPermission(user.role, ["payments.view", "payments.manage"])) return c.json({ error: "Anda tidak memiliki akses ke data ini." }, 403);
    const wanted = (c.req.query("status") ?? "review").split(",").filter((s): s is PaymentStatus => (PAYMENT_STATUSES as readonly string[]).includes(s));
    return c.json({ intents: await listIntents(c.var.db, user, wanted.length ? wanted : ["review"]) });
  });

  app.get("/intents/:id", async (c) => {
    const row = await getIntent(c.var.db, provider, c.req.param("id"));
    if (!row) return c.json({ error: "Pembayaran tidak ditemukan." }, 404);
    return c.json({ intent: toView(row) });
  });

  app.post("/intents/:id/cancel", async (c) => {
    const row = await getIntent(c.var.db, provider, c.req.param("id"));
    if (!row) return c.json({ error: "Pembayaran tidak ditemukan." }, 404);
    if (row.status !== "pending") return c.json({ error: "Pembayaran ini tidak dapat dibatalkan." }, 409);
    const updated = await changeStatus(c.var.db, provider, row.id, "cancelled");
    return c.json({ intent: toView(updated ?? row) });
  });

  app.post("/intents/:id/confirm", async (c) => {
    const row = await getIntent(c.var.db, provider, c.req.param("id"));
    if (!row) return c.json({ error: "Pembayaran tidak ditemukan." }, 404);
    if (row.provider !== MANUAL_PROVIDER) return c.json({ error: "Hanya untuk transfer manual." }, 400);
    if (row.status !== "pending") return c.json({ error: "Status pembayaran sudah berubah." }, 409);
    const updated = await changeStatus(c.var.db, provider, row.id, "review");
    return c.json({ intent: toView(updated ?? row) });
  });

  app.post("/intents/:id/verify", requireAuth, async (c) => {
    const user = c.var.user;
    if (!hasAnyPermission(user.role, ["payments.manage"])) return c.json({ error: "Hanya bendahara yang dapat memverifikasi pembayaran." }, 403);
    const parsed = verifyBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Data tidak valid." }, 400);
    const row = await getIntent(c.var.db, provider, c.req.param("id"));
    const inBranch = row && (!row.branchKey || GLOBAL_ROLES.includes(user.role) || row.branchKey === user.branchId);
    if (!row || !inBranch) return c.json({ error: "Pembayaran tidak ditemukan." }, 404);
    if (row.status !== "review") return c.json({ error: "Pembayaran ini tidak sedang menunggu verifikasi." }, 409);
    const updated = await changeStatus(c.var.db, provider, row.id, parsed.data.approve ? "paid" : "pending");
    return c.json({ intent: toView(updated ?? row) });
  });

  app.post("/intents/:id/simulate", async (c) => {
    if (!provider.simulated) return c.json({ error: "Simulasi hanya tersedia di mode sandbox." }, 403);
    // Simulating marks a payment paid without money. On a production server only treasurers may do it (a demo).
    if (isProd) {
      const user = await optionalUser(c);
      if (!user || !hasPermission(user.role, "payments.manage")) return c.json({ error: "Simulasi pembayaran hanya untuk bendahara." }, 403);
    }
    const parsed = simulateBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "Data tidak valid." }, 400);
    const row = await getIntent(c.var.db, provider, c.req.param("id"));
    if (!row) return c.json({ error: "Pembayaran tidak ditemukan." }, 404);
    if (row.provider !== provider.id) return c.json({ error: "Transfer manual diverifikasi oleh bendahara." }, 400);
    // Goes through the real webhook path: signed body → verify → parse → record event → change status.
    const rawBody = JSON.stringify({
      event_id: randomUUID(),
      order_id: row.orderId,
      reference: row.providerRef,
      status: parsed.data.result,
      amount: row.totalAmount,
      paid_at: parsed.data.result === "paid" ? new Date().toISOString() : undefined,
    });
    const signer = (provider as PaymentProvider & { sign?: (body: string) => string }).sign;
    if (!signer) return c.json({ error: "Provider ini tidak mendukung simulasi." }, 400);
    try {
      const outcome = await handleWebhook(c.var.db, provider, { headers: { "x-sandbox-signature": signer(rawBody) }, rawBody });
      const fresh = await getIntent(c.var.db, provider, row.id);
      return c.json({ intent: toView(fresh ?? outcome.intent ?? row) });
    } catch (e) {
      return fail(c, e);
    }
  });

  app.post("/webhooks/:provider", async (c) => {
    if (c.req.param("provider") !== provider.id) return c.json({ error: "Provider tidak aktif." }, 404);
    const headers: Record<string, string | undefined> = {};
    c.req.raw.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    try {
      const outcome = await handleWebhook(c.var.db, provider, { headers, rawBody: await c.req.text() });
      const body = provider.webhookResponse && outcome.event ? provider.webhookResponse(outcome.event) : { ok: true };
      return c.json(body as object);
    } catch (e) {
      return fail(c, e);
    }
  });

  return app;
}
