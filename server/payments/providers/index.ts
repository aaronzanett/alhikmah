import type { PaymentProvider } from "../provider";
import { sandboxProvider } from "./sandbox";

export interface ProviderConfig {
  provider: string;
  mode: "sandbox" | "production";
  merchantId: string;
  clientKey: string;
  serverKey: string;
  webhookSecret: string;
}

/**
 * Registered gateway adapters, by the PAYMENT_PROVIDER value in `.env`.
 * To connect a real gateway, add its adapter here, e.g.
 *   midtrans: (cfg) => midtransProvider(cfg),
 *   xendit: (cfg) => xenditProvider(cfg),
 * See docs/payment-gateway.md for the checklist.
 */
const FACTORIES: Record<string, (cfg: ProviderConfig) => PaymentProvider> = {
  sandbox: (cfg) => sandboxProvider({ webhookSecret: cfg.webhookSecret }),
};

export const registeredProviders = () => Object.keys(FACTORIES);

export function createProvider(cfg: ProviderConfig): PaymentProvider {
  const factory = FACTORIES[cfg.provider];
  if (!factory) {
    throw new Error(`Unknown PAYMENT_PROVIDER "${cfg.provider}". Registered: ${registeredProviders().join(", ")}. See docs/payment-gateway.md.`);
  }
  return factory(cfg);
}
