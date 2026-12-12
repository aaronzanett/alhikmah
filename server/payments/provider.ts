import type { PaymentChannel, PaymentInstructions, PaymentStatus } from "../../src/lib/payments/channels";

/**
 * The contract every payment gateway adapter implements (Midtrans, Xendit, Duitku, Tripay, iPaymu, …).
 * The rest of the server only talks to this interface, so connecting a real gateway means writing one adapter
 * in `server/payments/providers/` and registering it in `providers/index.ts`. See docs/payment-gateway.md.
 */

export interface ChargeRequest {
  orderId: string;
  /** Whole Rupiah the payer must pay (base + fee). */
  amount: number;
  channel: PaymentChannel;
  description: string;
  customer: { name: string; email?: string | null; phone?: string | null };
  expiresAt: Date;
}

export interface ChargeResult {
  /** The provider's id for this charge (used to match webhooks and to cancel). */
  providerRef: string;
  instructions: PaymentInstructions;
  /** When the provider sets its own expiry. */
  expiresAt?: Date;
}

/** A webhook / status check, translated into the app's terms. */
export interface PaymentEvent {
  /** Unique per notification; repeated deliveries carry the same id. */
  eventId: string;
  orderId: string;
  providerRef?: string;
  status: Exclude<PaymentStatus, "review">;
  /** Amount the provider says was paid (checked against the intent). */
  amount?: number;
  paidAt?: Date;
}

export interface WebhookRequest {
  headers: Record<string, string | undefined>;
  rawBody: string;
}

/** A permanent ("fixed" / "static") virtual account that belongs to one santri and accepts any number of transfers. */
export interface FixedVaRequest {
  /** Our id for the account: the santri's NIS. */
  externalId: string;
  name: string;
  /** Issuer code: bca, bni, bri, mandiri, bsi, permata. */
  bank: string;
}

export interface FixedVaResult {
  bank: string;
  bankName: string;
  vaNumber: string;
  /** The provider's id for the account (used to match its "transfer received" callbacks). */
  providerRef: string;
}

export interface PaymentProvider {
  id: string;
  label: string;
  /** True for the simulated provider: the app offers a "simulate payment" button. */
  simulated: boolean;
  /** Channel codes this provider can charge (manual transfer is handled by the app itself). */
  supports: (channel: PaymentChannel) => boolean;
  createCharge: (req: ChargeRequest) => Promise<ChargeResult>;
  /** Checks the webhook signature / callback token. Must be constant-time. */
  verifyWebhook: (req: WebhookRequest) => boolean | Promise<boolean>;
  /** Turns the webhook body into an event. Throw on bodies that are not payment notifications. */
  parseWebhook: (req: WebhookRequest) => PaymentEvent;
  /** Optional: what the webhook handler must answer (some gateways expect a specific body). */
  webhookResponse?: (event: PaymentEvent) => unknown;
  /** Optional: cancel / expire an unpaid charge at the provider. */
  cancelCharge?: (providerRef: string) => Promise<void>;
  /**
   * Optional: open a permanent VA for one santri (Xendit "fixed VA" and similar). Transfers into it are applied to
   * that santri's oldest unpaid bills by `applyFixedVaPayment` (server/payments/fixed-va.ts).
   */
  createFixedVa?: (req: FixedVaRequest) => Promise<FixedVaResult>;
  /** Optional: ask the provider for the current status (used when a webhook may have been missed). */
  fetchStatus?: (orderId: string, providerRef: string | null) => Promise<PaymentEvent | null>;
}

export class PaymentError extends Error {
  constructor(message: string, public status: 400 | 403 | 404 | 409 | 422 | 502 = 400) {
    super(message);
  }
}
