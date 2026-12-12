import { createStore } from "@/lib/store";
import { dateTimeOffset, localDay, seeded } from "@/lib/dates";
import { mockStudents } from "@/data/mockData";
import type { PocketAccount } from "@/lib/finance";

export interface PocketMoneyAccount extends PocketAccount {
  nis: string;
  student: string;
  branch: string;
  className: string;
  cardNumber: string;
  /** Opaque token encoded in the QR code; never contains personal data. */
  qrToken: string;
}

export interface PocketTx {
  id: string;
  at: string;
  nis: string;
  type: "Top Up" | "Belanja" | "Koreksi";
  amount: number;
  merchant: string;
  operator: string;
  status: "Berhasil" | "Ditolak";
  reason?: string;
}

export const MERCHANTS = ["Kantin Utama", "Koperasi Santri", "Laundry", "Kantin Putri", "Fotokopi"];

const rand = seeded(4242);
const active = mockStudents.filter((s) => s.status === "Aktif");

const accounts: PocketMoneyAccount[] = active.map((s, i) => ({
  nis: s.nis,
  student: s.name,
  branch: s.branch,
  className: s.class,
  cardNumber: `6011 ${s.nis.slice(0, 4)} ${s.nis.slice(4)}0 ${String(1000 + i).slice(-4)}`,
  qrToken: `ALH-PM-${(Math.floor(rand() * 0xffffff) + 0x100000).toString(16).toUpperCase()}${i}`,
  balance: 50000 + Math.floor(rand() * 30) * 5000,
  dailyLimit: [20000, 25000, 30000][i % 3],
  perTransactionLimit: [15000, 20000][i % 2],
  status: i === 7 ? "Diblokir" : "Aktif",
}));

const txs: PocketTx[] = [];
let n = 0;
for (const a of accounts.slice(0, 14)) {
  txs.push({ id: `PM-${++n}`, at: dateTimeOffset(-6, "16:00"), nis: a.nis, type: "Top Up", amount: 150000, merchant: "Transfer Wali", operator: "Bendahara", status: "Berhasil" });
  for (let d = 5; d >= 0; d--) {
    const count = Math.floor(rand() * 3);
    for (let j = 0; j < count; j++) {
      const amount = (2 + Math.floor(rand() * 5)) * 2000;
      txs.push({
        id: `PM-${++n}`, at: dateTimeOffset(-d, `${10 + j * 3}:${String(Math.floor(rand() * 59)).padStart(2, "0")}`), nis: a.nis, type: "Belanja",
        amount, merchant: MERCHANTS[Math.floor(rand() * MERCHANTS.length)], operator: "Kasir", status: "Berhasil",
      });
    }
  }
}

export const pocketAccountStore = createStore<PocketMoneyAccount[]>("pocket_accounts", accounts);
export const pocketTxStore = createStore<PocketTx[]>("pocket_txs", txs.sort((a, b) => b.at.localeCompare(a.at)));

export function spentOn(txs: PocketTx[], nis: string, date: string): number {
  return txs
    .filter((t) => t.nis === nis && t.type === "Belanja" && t.status === "Berhasil" && localDay(t.at) === date)
    .reduce((s, t) => s + t.amount, 0);
}
