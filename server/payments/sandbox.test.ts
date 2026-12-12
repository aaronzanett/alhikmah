// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PAYMENT_CHANNELS, canTransition } from "../../src/lib/payments/channels";
import { chargeAmounts } from "../../src/lib/payments/amounts";
import { crc16, sandboxProvider, sandboxQris, signSandbox } from "./providers/sandbox";

const channel = (code: string) => PAYMENT_CHANNELS.find((c) => c.code === code)!;

describe("sandbox provider", () => {
  const provider = sandboxProvider({ webhookSecret: "s3cret" });
  const req = (code: string) => ({ orderId: "PSB-20270105-ABCD1234", amount: 300800, channel: channel(code), description: "x", customer: { name: "Wali" }, expiresAt: new Date() });

  it("computes the EMVCo CRC16 checksum", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("builds a QRIS payload with the amount and a valid checksum", () => {
    const qr = sandboxQris("ORDER-1", 300800);
    expect(qr).toContain("5406300800");
    expect(qr.slice(-4)).toBe(crc16(qr.slice(0, -4)));
  });

  it("returns stable VA numbers with the bank prefix", async () => {
    const a = await provider.createCharge(req("va_mandiri"));
    const b = await provider.createCharge(req("va_mandiri"));
    expect(a.instructions.vaNumber).toMatch(/^89608\d{11}$/);
    expect(a.instructions.vaNumber).toBe(b.instructions.vaNumber);
    expect((await provider.createCharge(req("indomaret"))).instructions.paymentCode).toMatch(/^IDM\d{10}$/);
    expect(provider.supports(channel("transfer_manual"))).toBe(false);
  });

  it("verifies webhook signatures", () => {
    const body = JSON.stringify({ event_id: "1", order_id: "O", status: "paid", amount: 1 });
    expect(provider.verifyWebhook({ headers: { "x-sandbox-signature": signSandbox(body, "s3cret") }, rawBody: body })).toBe(true);
    expect(provider.verifyWebhook({ headers: { "x-sandbox-signature": signSandbox(body, "other") }, rawBody: body })).toBe(false);
    expect(provider.verifyWebhook({ headers: {}, rawBody: body })).toBe(false);
    expect(provider.parseWebhook({ headers: {}, rawBody: body })).toMatchObject({ orderId: "O", status: "paid" });
  });
});

describe("payment rules", () => {
  it("allows only sensible status changes", () => {
    expect(canTransition("pending", "paid")).toBe(true);
    expect(canTransition("pending", "review")).toBe(true);
    expect(canTransition("review", "pending")).toBe(true);
    expect(canTransition("expired", "paid")).toBe(true); // late payment still recorded
    expect(canTransition("paid", "failed")).toBe(false);
    expect(canTransition("expired", "pending")).toBe(false);
    expect(canTransition("cancelled", "review")).toBe(false);
  });

  it("adds the service fee only for gateway channels when the payer pays it", () => {
    expect(chargeAmounts("Rp 300.000", { payerPaysFee: true, manual: false })).toMatchObject({ base: 300000, total: 300000 + chargeAmounts(300000, { payerPaysFee: true, manual: false }).fee });
    expect(chargeAmounts(300000, { payerPaysFee: true, manual: false }).fee).toBeGreaterThan(0);
    expect(chargeAmounts(300000, { payerPaysFee: true, manual: true }).fee).toBe(0);
    expect(chargeAmounts(300000, { payerPaysFee: false, manual: false }).fee).toBe(0);
  });
});
