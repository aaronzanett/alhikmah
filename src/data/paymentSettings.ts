import { createStore } from "@/lib/store";
import { DEFAULT_PAYMENT_SETTINGS, type PaymentSettings } from "@/lib/payments/channels";

/** Gateway settings (Admin › Pembayaran › Pengaturan gateway). API keys are never stored here: they live in the server `.env`. */
export const paymentSettingsStore = createStore<PaymentSettings>("payment_settings", DEFAULT_PAYMENT_SETTINGS, {
  normalize: (s) => ({ ...DEFAULT_PAYMENT_SETTINGS, ...s }),
});
