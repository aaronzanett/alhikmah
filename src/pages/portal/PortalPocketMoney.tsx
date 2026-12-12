import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { CreditCard, Lock, Unlock, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataList, Pill, ProgressBar, Section } from "@/components/kit";
import { useChild } from "@/hooks/use-child";
import { useStore } from "@/lib/store";
import { formatRupiah, parseRupiah } from "@/lib/finance";
import { fmtDateTime, today } from "@/lib/dates";
import { pocketAccountStore, pocketTxStore, spentOn } from "@/data/pocketMoneyData";
import { paymentStore } from "@/data/schoolData";
import { TopUpDialog } from "@/components/payments/TopUpDialog";
import type { PaymentIntentView } from "@/lib/payments/channels";

const PortalPocketMoney = () => {
  const { nis } = useChild();
  const account = useStore(pocketAccountStore).find((a) => a.nis === nis);
  const allTxs = useStore(pocketTxStore);
  const txs = allTxs.filter((t) => t.nis === nis);
  const [limitOpen, setLimitOpen] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [daily, setDaily] = useState(String(account?.dailyLimit ?? 25000));
  const handlePaid = useCallback((intent: PaymentIntentView) => {
    toast.success(`Top up ${formatRupiah(intent.base)} berhasil`, { description: "Saldo uang saku sudah bertambah." });
    pocketAccountStore.reset();
    pocketTxStore.reset();
    paymentStore.reset();
  }, []);

  if (!account) return <p className="text-sm text-muted-foreground">Akun uang saku belum dibuat.</p>;
  const spent = spentOn(allTxs, nis, today());
  const patch = (p: Partial<typeof account>) => pocketAccountStore.set((prev) => prev.map((a) => (a.nis === nis ? { ...a, ...p } : a)));

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground">Uang Saku</h2>

      <div className="rounded-2xl gradient-primary text-primary-foreground p-5 space-y-4 shadow-card">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs opacity-80 flex items-center gap-1"><Wallet className="h-3.5 w-3.5" />Saldo uang saku</p>
            <p className="text-3xl font-bold">{formatRupiah(account.balance)}</p>
            <p className="text-[11px] opacity-80 font-mono mt-1">{account.cardNumber}</p>
          </div>
          <div className="bg-white p-1.5 rounded-lg"><QRCodeSVG value={account.qrToken} size={64} /></div>
        </div>
        <div>
          <div className="flex justify-between text-[11px] opacity-90 mb-1"><span>Belanja hari ini {formatRupiah(spent)}</span><span>Batas {formatRupiah(account.dailyLimit)}</span></div>
          <div className="h-2 rounded-full bg-white/25 overflow-hidden"><div className="h-full bg-white" style={{ width: `${Math.min(100, (spent / account.dailyLimit) * 100)}%` }} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setTopUpOpen(true)}>Top up</Button>
          <Button size="sm" variant="secondary" onClick={() => { setDaily(String(account.dailyLimit)); setLimitOpen(true); }}>Atur batas</Button>
          <Button size="sm" variant="secondary" onClick={() => {
            patch({ status: account.status === "Aktif" ? "Diblokir" : "Aktif" });
            toast.success(account.status === "Aktif" ? "Kartu diblokir — transaksi kantin ditolak" : "Kartu diaktifkan kembali");
          }}>
            {account.status === "Aktif" ? <><Lock className="h-3.5 w-3.5 mr-1" />Blokir kartu</> : <><Unlock className="h-3.5 w-3.5 mr-1" />Aktifkan</>}
          </Button>
        </div>
      </div>

      <Section title="Transaksi terakhir">
        <DataList
          rows={txs}
          unit="transaksi"
          filter={{
            search: (t) => t.merchant,
            searchPlaceholder: "Cari merchant...",
            filters: [
              { key: "type", label: "Jenis", get: (t) => t.type },
              { key: "status", label: "Status", get: (t) => t.status },
              { key: "merchant", label: "Merchant", get: (t) => t.merchant },
            ],
            dateRange: { label: "Waktu", get: (t) => t.at },
          }}
          render={(t) => (
            <div key={t.id} className="flex items-center justify-between px-5 py-3">
              <div>
                <p className="text-sm">{t.merchant}</p>
                <p className="text-[10px] text-muted-foreground">{fmtDateTime(t.at)}{t.status === "Ditolak" && ` · ditolak: ${t.reason}`}</p>
              </div>
              <span className={t.status === "Ditolak" ? "text-muted-foreground line-through text-sm" : t.type === "Top Up" ? "text-green-600 font-semibold text-sm" : "text-sm font-medium"}>
                {t.type === "Top Up" ? "+" : "−"}{formatRupiah(t.amount)}
              </span>
            </div>
          )}
        />
      </Section>
      <p className="text-[11px] text-muted-foreground flex items-center gap-1"><CreditCard className="h-3 w-3" />Uang saku terpisah dari tabungan. Batas per transaksi {formatRupiah(account.perTransactionLimit)} · status kartu <Pill tone={account.status === "Aktif" ? "success" : "danger"}>{account.status}</Pill></p>

      <Dialog open={limitOpen} onOpenChange={setLimitOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Batas belanja harian</DialogTitle><DialogDescription>Berlaku mulai transaksi berikutnya.</DialogDescription></DialogHeader>
          <div className="space-y-2">
            <Label>Batas per hari (Rp)</Label>
            <Input inputMode="numeric" value={daily} onChange={(e) => setDaily(e.target.value)} />
            <div className="flex gap-1.5">{[15000, 25000, 40000].map((v) => <Button key={v} size="sm" variant="outline" onClick={() => setDaily(String(v))}>{formatRupiah(v)}</Button>)}</div>
            <ProgressBar value={(spent / Math.max(1, parseRupiah(daily))) * 100} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLimitOpen(false)}>Batal</Button>
            <Button onClick={() => {
              const v = parseRupiah(daily);
              if (v < account.perTransactionLimit) return toast.error(`Minimal ${formatRupiah(account.perTransactionLimit)} (batas per transaksi)`);
              patch({ dailyLimit: v });
              toast.success("Batas harian diperbarui");
              setLimitOpen(false);
            }}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TopUpDialog
        open={topUpOpen}
        onOpenChange={setTopUpOpen}
        purpose="pocket_topup"
        nis={nis}
        title="Top up uang saku"
        description={`Saldo kartu ${account.student} bertambah setelah pembayaran dikonfirmasi.`}
        quickAmounts={[25000, 50000, 100000, 200000]}
        onPaid={handlePaid}
      />
    </motion.div>
  );
};

export default PortalPocketMoney;
