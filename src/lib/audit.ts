import { useCallback } from "react";
import { createStore, newId } from "@/lib/store";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { roleDisplayNames } from "@/types/auth";

export type AuditAction = "create" | "update" | "delete" | "import" | "approve" | "reject" | "export" | "view_sensitive" | "restore" | "bulk";

/** Modules whose changes must be audited (grades & money are mandatory; others are best-effort). */
export type AuditModule =
  | "Nilai" | "Tagihan" | "Pembayaran" | "Pengeluaran" | "Tabungan" | "Uang Saku" | "Honorarium"
  | "Santri" | "Kenaikan Kelas" | "Pelanggaran" | "Perizinan" | "Data Pribadi" | "Backup" | "Tahfidz" | "Penerimaan Santri";

export interface AuditEntry {
  id: string;
  at: string; // ISO timestamp
  actor: string;
  role: string;
  branch: string;
  module: AuditModule;
  action: AuditAction;
  recordId: string;
  summary: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

const seed: AuditEntry[] = [
  {
    id: "AUD-SEED-1", at: "2026-03-11T09:12:00+07:00", actor: "Ust. Ahmad Syafii", role: "Staff Akademik", branch: "Pusat",
    module: "Nilai", action: "update", recordId: "G-0012", summary: "Nilai UTS Fiqih Ahmad Fauzi diubah 78 → 84",
    before: { score: 78 }, after: { score: 84 },
  },
  {
    id: "AUD-SEED-2", at: "2026-03-10T14:03:00+07:00", actor: "Siti Rahayu", role: "Bendahara", branch: "Pusat",
    module: "Tagihan", action: "update", recordId: "BLL002", summary: "Diskon SPP Siti Aisyah ditetapkan Rp 50.000",
    before: { discount: "0", total: "600000" }, after: { discount: "50000", total: "550000" },
  },
  {
    id: "AUD-SEED-3", at: "2026-03-09T08:45:00+07:00", actor: "Admin Pusat", role: "Super Admin", branch: "Pusat",
    module: "Tabungan", action: "create", recordId: "T1", summary: "Setoran tabungan Ahmad Fauzi Rp 200.000",
    before: null, after: { type: "deposit", amount: 200000 },
  },
];

export const auditStore = createStore<AuditEntry[]>("audit_log", seed);

/** Shallow diff of two records — only changed keys are kept. */
export function diffRecords(before: Record<string, unknown>, after: Record<string, unknown>) {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      b[key] = before[key];
      a[key] = after[key];
    }
  }
  return { before: b, after: a, changed: Object.keys(a) };
}

export function appendAudit(entry: Omit<AuditEntry, "id" | "at"> & { at?: string }) {
  const full: AuditEntry = { id: newId("AUD"), at: entry.at ?? new Date().toISOString(), ...entry };
  auditStore.set((prev) => [full, ...prev].slice(0, 2000));
  return full;
}

/** Hook that stamps the current user & branch onto audit entries. */
export function useAudit() {
  const { user } = useAuth();
  const { branch } = useBranch();
  return useCallback(
    (entry: Omit<AuditEntry, "id" | "at" | "actor" | "role" | "branch"> & { branch?: string }) =>
      appendAudit({
        actor: user?.name ?? "Sistem",
        role: user ? roleDisplayNames[user.role].id : "Sistem",
        ...entry,
        branch: entry.branch ?? (branch === "all" ? "Semua" : branch),
      }),
    [user, branch],
  );
}
