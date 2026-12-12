import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentChannel, PaymentInstructions } from "../../../src/lib/payments/channels";
import type { ChargeRequest, PaymentEvent, PaymentProvider, WebhookRequest } from "../provider";

/**
 * Simulated gateway for development and demos. It returns realistic VA numbers, QRIS payloads and payment codes,
 * but nothing can actually be paid: the payment is confirmed with the "simulate" endpoint, which sends a signed
 * webhook through exactly the same path a real gateway uses.
 */

export const SANDBOX_SIGNATURE_HEADER = "x-sandbox-signature";
const DEV_SECRET = "sandbox-dev-secret";

const BANKS: Record<string, { name: string; prefix: string; app: string }> = {
  bca: { name: "BCA", prefix: "39358", app: "BCA mobile / KlikBCA" },
  bni: { name: "BNI", prefix: "8808", app: "BNI Mobile Banking" },
  bri: { name: "BRI", prefix: "26215", app: "BRImo" },
  mandiri: { name: "Mandiri", prefix: "89608", app: "Livin' by Mandiri" },
  bsi: { name: "BSI", prefix: "9347", app: "BSI Mobile" },
  permata: { name: "Permata", prefix: "8625", app: "PermataMobile X" },
};

/** Deterministic digits from the order id, so the same charge always shows the same number. */
function digits(seed: string, length: number) {
  const hex = createHash("sha256").update(seed).digest("hex");
  let out = "";
  for (let i = 0; out.length < length; i++) out += (parseInt(hex.slice(i * 2, i * 2 + 2), 16) % 10).toString();
  return out;
}

/** CRC16-CCITT (0x1021, init 0xFFFF), as used by EMVCo / QRIS payloads. */
export function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** A dynamic QRIS payload (EMVCo format) with the amount and order id. Valid structure, but not payable. */
export function sandboxQris(orderId: string, amount: number) {
  const body =
    tlv("00", "01") +
    tlv("01", "12") + // dynamic QR
    tlv("26", tlv("00", "ID.CO.QRIS.WWW") + tlv("01", `93600000${digits(orderId, 10)}`) + tlv("02", "SANDBOX") + tlv("03", "UMI")) +
    tlv("52", "8211") + // merchant category: schools
    tlv("53", "360") + // IDR
    tlv("54", String(amount)) +
    tlv("58", "ID") +
    tlv("59", "PESANTREN AL HIKMAH") +
    tlv("60", "BEKASI") +
    tlv("62", tlv("01", orderId.slice(0, 25)));
  const withCrcTag = `${body}6304`;
  return withCrcTag + crc16(withCrcTag);
}

function instructionsFor(channel: PaymentChannel, req: ChargeRequest): PaymentInstructions {
  const amount = `Rp ${req.amount.toLocaleString("id-ID")}`;
  if (channel.type === "va") {
    const bank = BANKS[channel.issuer] ?? { name: channel.short, prefix: "8000", app: "aplikasi bank" };
    const vaNumber = bank.prefix + digits(req.orderId, 16 - bank.prefix.length);
    return {
      type: "va",
      bankName: bank.name,
      vaNumber,
      steps: [
        `Buka ${bank.app}, pilih menu Transfer › Virtual Account.`,
        `Masukkan nomor Virtual Account ${vaNumber}.`,
        `Pastikan nama tagihan dan jumlah ${amount} sudah sesuai, lalu konfirmasi.`,
        "Status pembayaran akan diperbarui otomatis dalam beberapa detik setelah berhasil.",
      ],
    };
  }
  if (channel.type === "qris") {
    return {
      type: "qris",
      qrString: sandboxQris(req.orderId, req.amount),
      steps: [
        "Buka aplikasi e-wallet atau m-banking yang mendukung QRIS.",
        "Pindai kode QR di layar ini.",
        `Periksa nama merchant Pesantren Al-Hikmah dan jumlah ${amount}, lalu bayar.`,
      ],
    };
  }
  if (channel.type === "ewallet") {
    return {
      type: "ewallet",
      qrString: sandboxQris(req.orderId, req.amount),
      deeplink: `${channel.issuer}://pay?order=${encodeURIComponent(req.orderId)}`,
      steps: [
        `Di ponsel: ketuk "Buka ${channel.label}" lalu setujui pembayaran ${amount}.`,
        `Di komputer: pindai kode QR dengan aplikasi ${channel.label}.`,
      ],
    };
  }
  // retail
  const paymentCode = `${channel.issuer === "indomaret" ? "IDM" : "ALF"}${digits(req.orderId, 10)}`;
  return {
    type: "retail",
    paymentCode,
    steps: [
      `Datang ke kasir ${channel.label} terdekat dan sampaikan ingin membayar tagihan "Pesantren Al-Hikmah".`,
      `Tunjukkan kode pembayaran ${paymentCode}.`,
      `Bayar ${amount} (kasir dapat menambahkan biaya admin gerai) dan simpan struknya.`,
    ],
  };
}

export function signSandbox(rawBody: string, secret: string) {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

interface SandboxWebhook {
  event_id: string;
  order_id: string;
  reference: string;
  status: PaymentEvent["status"];
  amount: number;
  paid_at?: string;
}

export function sandboxProvider(opts: { webhookSecret?: string } = {}): PaymentProvider & { sign: (rawBody: string) => string } {
  // The built-in secret is public (it is in the source), so it is never used in production.
  if (!opts.webhookSecret && process.env.NODE_ENV === "production") throw new Error("PAYMENT_WEBHOOK_SECRET is required in production");
  const secret = opts.webhookSecret || DEV_SECRET;
  return {
    id: "sandbox",
    label: "Sandbox (simulasi)",
    simulated: true,
    supports: (channel) => channel.type !== "transfer",
    sign: (rawBody) => signSandbox(rawBody, secret),
    async createFixedVa(req) {
      const bank = BANKS[req.bank];
      if (!bank) throw new Error(`Bank VA tidak dikenal: ${req.bank}`);
      // Prefix + NIS, so every santri's number is unique and easy to trace back.
      const vaNumber = bank.prefix + req.externalId.replace(/\D/g, "").padStart(16 - bank.prefix.length, "0");
      return { bank: req.bank, bankName: bank.name, vaNumber, providerRef: `SBX-FVA-${req.externalId}` };
    },
    async createCharge(req) {
      return { providerRef: `SBX-${digits(req.orderId, 12)}`, instructions: instructionsFor(req.channel, req) };
    },
    verifyWebhook({ headers, rawBody }: WebhookRequest) {
      const given = headers[SANDBOX_SIGNATURE_HEADER] ?? "";
      const expected = signSandbox(rawBody, secret);
      return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    },
    parseWebhook({ rawBody }) {
      const body = JSON.parse(rawBody) as SandboxWebhook;
      if (!body?.order_id || !body.event_id) throw new Error("Not a sandbox payment notification");
      return {
        eventId: body.event_id,
        orderId: body.order_id,
        providerRef: body.reference,
        status: body.status,
        amount: body.amount,
        paidAt: body.paid_at ? new Date(body.paid_at) : undefined,
      };
    },
  };
}
