import { api } from "@/lib/api";
import { formatRupiah } from "@/lib/finance";
import type { TriggerKey } from "@/lib/notificationTemplates";

export interface GuardianNoticeInput {
  trigger: TriggerKey;
  nis: string;
  vars?: Record<string, string | number>;
  /** Portal page the notice opens, e.g. "/portal/leave". */
  link?: string;
  /** Same trigger + ref is stored once (e.g. one late-return notice per leave). */
  ref?: string;
}

/**
 * Asks the server to notify guardians (POST /api/notify): it renders the template from Komunikasi › Notifikasi,
 * puts the notice in the guardian's portal inbox and queues WhatsApp/e-mail lines. Resolves to how many were stored
 * (0 when the template is off). Never throws: a failed notice must not undo the action that caused it.
 */
export async function notifyGuardians(items: GuardianNoticeInput[]): Promise<number> {
  if (!items.length) return 0;
  try {
    const { sent } = await api<{ sent: number }>("/notify", { body: { items } });
    return sent;
  } catch (e) {
    console.warn("Notifikasi wali gagal dikirim", e);
    return 0;
  }
}

export const rupiah = (n: number | string) => formatRupiah(typeof n === "number" ? n : Number(n) || 0);
