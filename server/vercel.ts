import { getRequestListener } from "@hono/node-server";
import { Hono } from "hono";
import { createApp } from "./app";
import { purgeExpiredSessions } from "./auth";
import { db } from "./db/client";
import { demoAccountsWithDefaultPassword } from "./db/demo";
import { env } from "./env";
import { createProvider } from "./payments/providers";

/*
 * Vercel serverless entry (bundled by scripts/build-vercel.mjs into .vercel/output/functions/api.func).
 * Same API as server/index.ts, minus what needs a long-running process:
 *  - no backup timer and no backup folder (Vercel has no lasting disk): "Unduh backup" still works, and the database
 *    provider keeps its own backups;
 *  - expired sessions are cleared by the daily Vercel Cron call to /api/cron/daily instead of an hourly timer.
 */

const paymentProvider = createProvider({
  provider: env.PAYMENT_PROVIDER,
  mode: env.PAYMENT_MODE,
  merchantId: env.PAYMENT_MERCHANT_ID,
  clientKey: env.PAYMENT_CLIENT_KEY,
  serverKey: env.PAYMENT_SERVER_KEY,
  webhookSecret: env.PAYMENT_WEBHOOK_SECRET,
});

// The deployment's own address (xyz-abc.vercel.app) may call the API too, besides APP_ORIGIN.
const extraOrigins = process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : [];
const api = createApp(db, {
  appOrigin: env.APP_ORIGIN,
  extraOrigins,
  paymentProvider,
  backupStorage: { dir: "", encryptionKey: env.BACKUP_ENCRYPTION_KEY },
});

// A live site must not keep the seeded demo accounts on their public default password. A long-running server refuses
// to start; a function answers 503 instead, and checks again at most once a minute until the passwords are changed.
let safe = env.NODE_ENV !== "production";
let lastCheck = 0;
let openAccounts: string[] = [];
async function demoAccountsOpen(): Promise<string[]> {
  if (safe) return [];
  if (Date.now() - lastCheck > 60_000) {
    lastCheck = Date.now();
    openAccounts = await demoAccountsWithDefaultPassword(db);
    safe = openAccounts.length === 0;
  }
  return openAccounts;
}

const app = new Hono();

// Daily Vercel Cron (see the crons entry written by scripts/build-vercel.mjs). Vercel sends CRON_SECRET as a bearer token.
app.get("/api/cron/daily", async (c) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || c.req.header("authorization") !== `Bearer ${secret}`) return c.json({ error: "Unauthorized" }, 401);
  await purgeExpiredSessions(db);
  return c.json({ ok: true });
});

app.all("*", async (c) => {
  const open = await demoAccountsOpen();
  if (open.length) {
    console.error(`Demo accounts still use the default password: ${open.join(", ")}`);
    return c.json({ error: "Server belum siap: akun demo masih memakai kata sandi bawaan. Jalankan `npm run db:secure-demo` pada database ini." }, 503);
  }
  return api.fetch(c.req.raw, c.env);
});

export default getRequestListener(app.fetch);
