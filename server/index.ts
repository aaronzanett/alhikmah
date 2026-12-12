import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { purgeExpiredSessions } from "./auth";
import { db } from "./db/client";
import { env } from "./env";
import { createProvider } from "./payments/providers";
import { startBackupSchedule } from "./backup-schedule";
import { demoAccountsWithDefaultPassword } from "./db/demo";

// A live server must not keep the seeded demo accounts on their public default password.
if (env.NODE_ENV === "production") {
  const open = await demoAccountsWithDefaultPassword(db);
  if (open.length) {
    console.error(`Refusing to start: these demo accounts still use the default password: ${open.join(", ")}. Change their passwords or disable them (Pengguna) first.`);
    process.exit(1);
  }
}

const paymentProvider = createProvider({
  provider: env.PAYMENT_PROVIDER,
  mode: env.PAYMENT_MODE,
  merchantId: env.PAYMENT_MERCHANT_ID,
  clientKey: env.PAYMENT_CLIENT_KEY,
  serverKey: env.PAYMENT_SERVER_KEY,
  webhookSecret: env.PAYMENT_WEBHOOK_SECRET,
});
const backupStorage = { dir: env.BACKUP_DIR, encryptionKey: env.BACKUP_ENCRYPTION_KEY };
const app = createApp(db, { appOrigin: env.APP_ORIGIN, paymentProvider, backupStorage });

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.warn(`API listening on http://localhost:${info.port}/api`);
  console.warn(`Payments: ${paymentProvider.label} — webhook URL ${env.PUBLIC_API_URL || `http://localhost:${info.port}/api`}/payments/webhooks/${paymentProvider.id}`);
});

// Daily automatic backup (Admin › Backup sets the time, retention and encryption).
startBackupSchedule(db, backupStorage);

// Clear dead sessions hourly.
setInterval(() => purgeExpiredSessions(db).catch((e) => console.error("session purge failed", e)), 60 * 60 * 1000).unref();
