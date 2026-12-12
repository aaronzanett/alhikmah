/**
 * Sending WhatsApp messages to guardians.
 *
 * No provider is connected yet, so every message waits in the outbox (`wa_outbox`) and the committee sends it with
 * one click (a wa.me link that opens WhatsApp with the text filled in), then marks it sent. To send automatically,
 * add an adapter here (e.g. Fonnte or the WhatsApp Cloud API) that returns { sent: true } and pick it from .env in
 * `whatsappSender()`. Callers already handle both outcomes.
 */

export interface WhatsAppSender {
  id: string;
  /** False = messages are sent by hand from the outbox. */
  automatic: boolean;
  send: (to: string, body: string) => Promise<{ sent: boolean; error?: string }>;
}

export const manualSender: WhatsAppSender = {
  id: "manual",
  automatic: false,
  send: async () => ({ sent: false }),
};

export function whatsappSender(): WhatsAppSender {
  return manualSender;
}
