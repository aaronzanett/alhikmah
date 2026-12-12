import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { isFinalStatus, type PaymentConfigView, type PaymentIntentView, type PaymentPurpose } from "./channels";

/** Browser side of /api/payments. Works the same whatever gateway the server is connected to. */

export const getPaymentConfig = () => api<PaymentConfigView>("/payments/config");

export const createPaymentIntent = (body: { purpose: PaymentPurpose; referenceId: string; method: string; verify?: string; amount?: number }) =>
  api<{ intent: PaymentIntentView }>("/payments/intents", { body }).then((r) => r.intent);

export const getPaymentIntent = (id: string, signal?: AbortSignal) =>
  api<{ intent: PaymentIntentView }>(`/payments/intents/${id}`, { signal }).then((r) => r.intent);

const action = (id: string, name: string, body: unknown = {}) =>
  api<{ intent: PaymentIntentView }>(`/payments/intents/${id}/${name}`, { body }).then((r) => r.intent);

export const cancelPaymentIntent = (id: string) => action(id, "cancel");
export const confirmManualTransfer = (id: string) => action(id, "confirm");
export const verifyManualTransfer = (id: string, approve: boolean) => action(id, "verify", { approve });
export const simulatePayment = (id: string, result: "paid" | "failed" | "expired") => action(id, "simulate", { result });

export const listPaymentIntents = (status: string[]) =>
  api<{ intents: PaymentIntentView[] }>(`/payments/intents?status=${status.join(",")}`).then((r) => r.intents);

export function usePaymentConfig() {
  const [config, setConfig] = useState<PaymentConfigView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    getPaymentConfig()
      .then((c) => alive && setConfig(c))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);
  return { config, error };
}

/**
 * Keeps a payment's status fresh while it is open: polls every few seconds (the webhook updates the server),
 * and again as soon as the tab becomes visible (the payer usually comes back from their banking app).
 */
export function usePaymentIntent(initial: PaymentIntentView | null, intervalMs = 4000) {
  const [intent, setIntent] = useState(initial);
  const id = intent?.id;
  const open = intent ? !isFinalStatus(intent.status) : false;
  const ctrl = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (!id) return;
    ctrl.current?.abort();
    ctrl.current = new AbortController();
    try {
      setIntent(await getPaymentIntent(id, ctrl.current.signal));
    } catch {
      /* keep the last known state; the next poll retries */
    }
  }, [id]);

  useEffect(() => setIntent(initial), [initial]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(refresh, intervalMs);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      ctrl.current?.abort();
    };
  }, [open, refresh, intervalMs]);

  return { intent, setIntent, refresh };
}
