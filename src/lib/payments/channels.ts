/**
 * Payment channels, statuses and the shapes shared by the browser and the API server.
 * Pure data (no React, no fetch) so `server/` can import it too.
 *
 * Every provider (Midtrans, Xendit, Duitku, Tripay, …) maps its own channel codes onto these,
 * so the app never needs to know which gateway is behind it.
 */

export type PaymentChannelType = "va" | "transfer" | "qris" | "ewallet" | "retail";

export interface PaymentChannel {
  /** Stable code used everywhere in the app and stored on each payment, e.g. "va_bca". */
  code: string;
  label: string;
  /** Short label for tables and filters, e.g. "VA BCA". */
  short: string;
  type: PaymentChannelType;
  /** Bank / issuer code a provider adapter can map from (bca, bni, gopay, …). */
  issuer: string;
}

export const PAYMENT_CHANNELS: PaymentChannel[] = [
  { code: "va_bca", label: "BCA Virtual Account", short: "VA BCA", type: "va", issuer: "bca" },
  { code: "va_bni", label: "BNI Virtual Account", short: "VA BNI", type: "va", issuer: "bni" },
  { code: "va_bri", label: "BRI Virtual Account", short: "VA BRI", type: "va", issuer: "bri" },
  { code: "va_mandiri", label: "Mandiri Virtual Account", short: "VA Mandiri", type: "va", issuer: "mandiri" },
  { code: "va_bsi", label: "BSI Virtual Account", short: "VA BSI", type: "va", issuer: "bsi" },
  { code: "va_permata", label: "Permata Virtual Account", short: "VA Permata", type: "va", issuer: "permata" },
  { code: "qris", label: "QRIS (semua e-wallet & m-banking)", short: "QRIS", type: "qris", issuer: "qris" },
  { code: "gopay", label: "GoPay", short: "GoPay", type: "ewallet", issuer: "gopay" },
  { code: "ovo", label: "OVO", short: "OVO", type: "ewallet", issuer: "ovo" },
  { code: "dana", label: "DANA", short: "DANA", type: "ewallet", issuer: "dana" },
  { code: "shopeepay", label: "ShopeePay", short: "ShopeePay", type: "ewallet", issuer: "shopeepay" },
  { code: "linkaja", label: "LinkAja", short: "LinkAja", type: "ewallet", issuer: "linkaja" },
  { code: "alfamart", label: "Alfamart / Alfamidi", short: "Alfamart", type: "retail", issuer: "alfamart" },
  { code: "indomaret", label: "Indomaret", short: "Indomaret", type: "retail", issuer: "indomaret" },
  { code: "transfer_manual", label: "Transfer bank (verifikasi manual)", short: "Transfer", type: "transfer", issuer: "manual" },
];

export const PAYMENT_TYPE_LABELS: Record<PaymentChannelType, string> = {
  va: "Virtual Account",
  qris: "QRIS",
  ewallet: "E-Wallet",
  retail: "Gerai Retail",
  transfer: "Transfer Bank",
};

/** Display order of the channel groups. */
export const PAYMENT_TYPE_ORDER: PaymentChannelType[] = ["va", "qris", "ewallet", "retail", "transfer"];

export const channelByCode = (code: string) => PAYMENT_CHANNELS.find((c) => c.code === code);

/**
 * pending   → waiting for the payer
 * review    → payer says they transferred manually; a treasurer must check the bank statement
 * paid      → money received (final)
 * failed / expired / cancelled → closed without payment (final)
 */
export const PAYMENT_STATUSES = ["pending", "review", "paid", "failed", "expired", "cancelled"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Menunggu pembayaran",
  review: "Menunggu verifikasi",
  paid: "Lunas",
  failed: "Gagal",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

/** Status as the Payments ledger (`payments` collection) shows it. */
export const LEDGER_STATUS: Record<PaymentStatus, "Sukses" | "Pending" | "Gagal"> = {
  pending: "Pending",
  review: "Pending",
  paid: "Sukses",
  failed: "Gagal",
  expired: "Gagal",
  cancelled: "Gagal",
};

export const isFinalStatus = (s: PaymentStatus) => s === "paid" || s === "failed" || s === "expired" || s === "cancelled";

/**
 * Whether a status change is allowed. Final states never change, except that a late "paid"
 * notification still wins over expired/cancelled (the money did arrive and must be recorded).
 */
export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  if (from === to) return false;
  if (from === "paid") return false;
  if (to === "paid") return true;
  if (isFinalStatus(from)) return false;
  if (to === "review") return from === "pending";
  if (to === "pending") return from === "review"; // a treasurer rejected the transfer proof
  return true;
}

export const PAYMENT_PURPOSES = ["registration", "bill", "savings", "pocket_topup"] as const;
/**
 * registration  → PSB fee of a registration record
 * bill          → a santri's bill (tagihan)
 * savings       → deposit into the santri's savings (tabungan); amount chosen by the wali
 * pocket_topup  → top-up of the santri's pocket-money card (uang saku); amount chosen by the wali
 */
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

export const PAYMENT_PURPOSE_LABELS: Record<PaymentPurpose, string> = {
  registration: "Pendaftaran",
  bill: "Tagihan",
  savings: "Setoran tabungan",
  pocket_topup: "Top up uang saku",
};

/** Purposes where the payer chooses the amount (within these limits, Rupiah). */
export const OPEN_AMOUNT_PURPOSES: PaymentPurpose[] = ["savings", "pocket_topup"];
export const OPEN_AMOUNT_LIMITS = { min: 10_000, max: 5_000_000 };

/** What the payer is shown for the chosen channel. Only the fields of that channel type are set. */
export interface PaymentInstructions {
  type: PaymentChannelType;
  /** VA: bank name and the virtual account number. */
  bankName?: string;
  vaNumber?: string;
  /** QRIS / e-wallet: EMV QR payload to render as a QR code. */
  qrString?: string;
  /** E-wallet: link that opens the wallet app (mobile). */
  deeplink?: string;
  /** Hosted checkout page from the provider, when it has one. */
  checkoutUrl?: string;
  /** Retail: code to show at the cashier. */
  paymentCode?: string;
  /** Manual transfer: the pondok's account. */
  accounts?: BankAccount[];
  /** Step-by-step guide shown under the details. */
  steps: string[];
}

export interface BankAccount {
  bank: string;
  number: string;
  holder: string;
}

/** A payment as the browser sees it (never includes provider secrets or raw payloads). */
export interface PaymentIntentView {
  id: string;
  orderId: string;
  purpose: PaymentPurpose;
  referenceId: string;
  description: string;
  payerName: string;
  method: string;
  channelType: PaymentChannelType;
  provider: string;
  base: number;
  fee: number;
  total: number;
  status: PaymentStatus;
  instructions: PaymentInstructions;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
}

/** Gateway settings the committee edits (Admin › Pembayaran › Pengaturan). Secrets stay in the server's `.env`. */
export interface PaymentSettings {
  /** Channel codes offered to payers. */
  enabledChannels: string[];
  /** How long a VA / QR stays payable. */
  expiryHours: number;
  /** Whether the payer pays the service fee on top (otherwise the pondok absorbs it). */
  payerPaysFee: boolean;
  /** Accounts shown for manual transfer. */
  bankAccounts: BankAccount[];
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  enabledChannels: ["va_bca", "va_bni", "va_bri", "va_mandiri", "va_bsi", "qris", "gopay", "ovo", "dana", "shopeepay", "transfer_manual"],
  expiryHours: 24,
  payerPaysFee: true,
  bankAccounts: [{ bank: "Bank Syariah Indonesia (BSI)", number: "7123456789", holder: "Yayasan Pesantren Al-Hikmah" }],
};

/** Public gateway configuration (GET /api/payments/config). */
export interface PaymentConfigView {
  provider: string;
  providerLabel: string;
  /** True while no real gateway is connected: payments can be simulated. */
  sandbox: boolean;
  channels: PaymentChannel[];
  expiryHours: number;
  payerPaysFee: boolean;
}
