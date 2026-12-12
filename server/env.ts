import "dotenv/config";
import { z } from "zod";

// A Vercel deployment (production or preview) always runs as production, and Vercel's edge rewrites
// X-Forwarded-For with the real client address, so it can be trusted there.
if (process.env.VERCEL_ENV) {
  process.env.NODE_ENV = "production";
  process.env.TRUST_PROXY ??= "true";
}
// On Vercel the site's own production address is the default browser origin (set APP_ORIGIN for a custom domain).
if (!process.env.APP_ORIGIN && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  process.env.APP_ORIGIN = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
}

// Server configuration comes from `.env` (see `.env.example`). Fail fast on a bad config.
const schema = z
  .object({
    // Under Vitest a placeholder is enough: unit tests never connect, and the API tests use TEST_DATABASE_URL
    // (they are skipped without it, e.g. in GitHub Actions).
    DATABASE_URL: process.env.VITEST ? z.string().default("postgres://localhost:5432/unused-in-tests") : z.string().min(1, "DATABASE_URL is required (see .env.example)"),
    PORT: z.coerce.number().int().positive().default(3001),
    /** Browser origin allowed to call the API with cookies (the Vite dev server by default). */
    APP_ORIGIN: z.string().default("http://localhost:8080"),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    // ─── Payment gateway (see docs/payment-gateway.md) ───
    /** Which adapter in server/payments/providers handles payments. "sandbox" = simulated, nothing is charged. */
    PAYMENT_PROVIDER: z.string().trim().toLowerCase().default("sandbox"),
    /** "sandbox" uses the provider's test environment; "production" moves real money. */
    PAYMENT_MODE: z.enum(["sandbox", "production"]).default("sandbox"),
    /** Merchant id / client key / server key from the provider's dashboard. */
    PAYMENT_MERCHANT_ID: z.string().default(""),
    PAYMENT_CLIENT_KEY: z.string().default(""),
    PAYMENT_SERVER_KEY: z.string().default(""),
    /** Secret used to check that webhooks really come from the provider. */
    PAYMENT_WEBHOOK_SECRET: z.string().default(""),
    /** Public URL of this API (for the webhook address given to the provider), e.g. https://pondok.sch.id/api */
    PUBLIC_API_URL: z.string().default(""),

    // ─── Automatic backups (see docs/BACKUP.md) ───
    /** Folder where the daily backups are written. */
    BACKUP_DIR: z.string().default("backups"),
    /** Secret for encrypting stored backups (AES-256-GCM). Required while "Enkripsi file backup" is on. */
    BACKUP_ENCRYPTION_KEY: z.string().default(""),

    // ─── Deployment ───
    /** Set to "true" behind a reverse proxy so rate limits use the proxy's X-Forwarded-For hop (see server/net.ts). */
    TRUST_PROXY: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
    /**
     * The sandbox gateway marks payments paid on request, so it is refused in production. Set to "true" only for a
     * demo server where no real money is involved.
     */
    ALLOW_SANDBOX_IN_PRODUCTION: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  })
  .superRefine((v, ctx) => {
    if (v.NODE_ENV === "production" && v.PAYMENT_PROVIDER === "sandbox" && !v.ALLOW_SANDBOX_IN_PRODUCTION) {
      ctx.addIssue({ code: "custom", path: ["PAYMENT_PROVIDER"], message: "The sandbox payment provider marks payments paid without money; configure a real provider (or ALLOW_SANDBOX_IN_PRODUCTION=true for a demo)" });
    }
    if (v.NODE_ENV === "production" && !v.PAYMENT_WEBHOOK_SECRET) {
      ctx.addIssue({ code: "custom", path: ["PAYMENT_WEBHOOK_SECRET"], message: "PAYMENT_WEBHOOK_SECRET is required in production" });
    }
    if (v.NODE_ENV === "production" && v.PAYMENT_PROVIDER !== "sandbox" && !v.PAYMENT_WEBHOOK_SECRET) {
      ctx.addIssue({ code: "custom", path: ["PAYMENT_WEBHOOK_SECRET"], message: "PAYMENT_WEBHOOK_SECRET is required for a live payment provider" });
    }
  });

export const env = schema.parse(process.env);
export const isProd = env.NODE_ENV === "production";
/** Running as a Vercel serverless function: no local disk, no background timers. */
export const onVercel = Boolean(process.env.VERCEL);
