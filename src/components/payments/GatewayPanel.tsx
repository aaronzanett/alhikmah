import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FlaskConical, Loader2, Plug, Plus, Settings2, Trash2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/finance";
import {
  PAYMENT_CHANNELS, PAYMENT_TYPE_LABELS, PAYMENT_TYPE_ORDER, type BankAccount, type PaymentIntentView, type PaymentSettings,
} from "@/lib/payments/channels";
import { listPaymentIntents, usePaymentConfig, verifyManualTransfer } from "@/lib/payments/client";
import { useStore } from "@/lib/store";
import { paymentSettingsStore } from "@/data/paymentSettings";
import { billStore } from "@/data/financeData";
import { paymentStore, registrationStore } from "@/data/schoolData";

/**
 * Admin › Pembayaran: which gateway is connected, manual transfers waiting for the treasurer, and the
 * gateway settings the committee can change (channels, expiry, fee, bank accounts).
 */
export function GatewayPanel() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("payments.manage");
  const { toast } = useToast();
  const { config } = usePaymentConfig();
  const [review, setReview] = useState<PaymentIntentView[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadReview = useCallback(() => {
    listPaymentIntents(["review"]).then(setReview).catch(() => setReview([]));
  }, []);
  useEffect(loadReview, [loadReview]);

  const verify = async (intent: PaymentIntentView, approve: boolean) => {
    setBusy(intent.id);
    try {
      await verifyManualTransfer(intent.id, approve);
      toast({
        title: approve ? "Pembayaran diverifikasi" : "Transfer ditolak",
        description: approve ? `${intent.orderId} ditandai lunas.` : `${intent.orderId} dikembalikan ke status menunggu pembayaran.`,
      });
      loadReview();
      paymentStore.reset();
      billStore.reset();
      registrationStore.reset();
    } catch (e) {
      toast({ title: "Gagal memverifikasi", description: e instanceof ApiError ? e.message : "Coba lagi.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${config?.sandbox ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"}`}>
          {config?.sandbox ? <FlaskConical className="h-5 w-5" aria-hidden="true" /> : <Plug className="h-5 w-5" aria-hidden="true" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-foreground">
            Gateway: {config ? config.providerLabel : "memuat…"}
            {config?.sandbox && <Badge variant="secondary" className="ml-2 align-middle text-[10px]">Belum terhubung</Badge>}
          </div>
          <p className="text-xs text-muted-foreground">
            {config?.sandbox
              ? "Pembayaran disimulasikan. Hubungkan gateway (Midtrans, Xendit, dll.) melalui .env server — lihat docs/payment-gateway.md."
              : `${config?.channels.length ?? 0} metode aktif · batas bayar ${config?.expiryHours ?? "-"} jam`}
          </p>
        </div>
        {canManage && (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setSettingsOpen(true)}>
            <Settings2 className="h-4 w-4" aria-hidden="true" /> Pengaturan gateway
          </Button>
        )}
      </div>

      {review && review.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
          <p className="mb-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
            {review.length} transfer manual menunggu verifikasi
          </p>
          <ul className="divide-y divide-amber-200 dark:divide-amber-500/20">
            {review.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{i.description || i.payerName}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{i.orderId}</span> · {formatRupiah(i.total)} · {new Date(i.createdAt).toLocaleString("id-ID")}
                  </p>
                </div>
                {canManage && (
                  <div className="flex gap-2">
                    <Button size="sm" className="h-8 gap-1" disabled={busy === i.id} onClick={() => verify(i, true)}>
                      {busy === i.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      Dana masuk
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 gap-1" disabled={busy === i.id} onClick={() => verify(i, false)}>
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Tolak
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {canManage && <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />}
    </div>
  );
}

function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const saved = useStore(paymentSettingsStore);
  const { toast } = useToast();
  const [draft, setDraft] = useState<PaymentSettings>(saved);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(saved);
      setError(null);
    }
  }, [open, saved]);

  const toggle = (code: string, on: boolean) =>
    setDraft((d) => ({ ...d, enabledChannels: on ? [...d.enabledChannels, code] : d.enabledChannels.filter((c) => c !== code) }));
  const setAccount = (idx: number, patch: Partial<BankAccount>) =>
    setDraft((d) => ({ ...d, bankAccounts: d.bankAccounts.map((a, i) => (i === idx ? { ...a, ...patch } : a)) }));

  const save = () => {
    if (!draft.enabledChannels.length) return setError("Aktifkan minimal satu metode pembayaran.");
    if (!(draft.expiryHours >= 1 && draft.expiryHours <= 168)) return setError("Batas waktu pembayaran 1–168 jam.");
    const accounts = draft.bankAccounts.filter((a) => a.bank.trim() || a.number.trim() || a.holder.trim());
    if (accounts.some((a) => !a.bank.trim() || !/^\d{5,20}$/.test(a.number.replace(/[\s-]/g, "")) || !a.holder.trim())) {
      return setError("Lengkapi nama bank, nomor rekening (angka) dan nama pemilik untuk setiap rekening.");
    }
    if (draft.enabledChannels.includes("transfer_manual") && !accounts.length) return setError("Transfer manual membutuhkan minimal satu rekening.");
    paymentSettingsStore.set({ ...draft, bankAccounts: accounts.map((a) => ({ ...a, number: a.number.replace(/[\s-]/g, "") })) });
    toast({ title: "Pengaturan gateway disimpan" });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pengaturan gateway pembayaran</DialogTitle>
          <DialogDescription>
            Metode yang ditawarkan ke wali & pendaftar. Kunci API gateway disimpan di server (.env), bukan di sini.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {PAYMENT_TYPE_ORDER.map((type) => (
            <fieldset key={type}>
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{PAYMENT_TYPE_LABELS[type]}</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PAYMENT_CHANNELS.filter((c) => c.type === type).map((c) => (
                  <label key={c.code} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-sm hover:bg-muted/40">
                    <Checkbox checked={draft.enabledChannels.includes(c.code)} onCheckedChange={(v) => toggle(c.code, v === true)} />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pay-expiry">Batas waktu pembayaran (jam)</Label>
              <Input
                id="pay-expiry"
                type="number"
                min={1}
                max={168}
                value={draft.expiryHours}
                onChange={(e) => setDraft((d) => ({ ...d, expiryHours: Number(e.target.value) }))}
              />
              <p className="text-xs text-muted-foreground">VA / QR kedaluwarsa setelah waktu ini.</p>
            </div>
            <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div>
                <Label htmlFor="pay-fee">Biaya layanan ditanggung pembayar</Label>
                <p className="text-xs text-muted-foreground">Mati: pondok menanggung biaya layanan.</p>
              </div>
              <Switch id="pay-fee" checked={draft.payerPaysFee} onCheckedChange={(v) => setDraft((d) => ({ ...d, payerPaysFee: v }))} />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Rekening untuk transfer manual</p>
            {draft.bankAccounts.map((a, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <Input aria-label="Nama bank" placeholder="Nama bank" value={a.bank} onChange={(e) => setAccount(i, { bank: e.target.value })} />
                <Input aria-label="Nomor rekening" placeholder="Nomor rekening" inputMode="numeric" value={a.number} onChange={(e) => setAccount(i, { number: e.target.value })} />
                <Input aria-label="Atas nama" placeholder="Atas nama" value={a.holder} onChange={(e) => setAccount(i, { holder: e.target.value })} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Hapus rekening"
                  onClick={() => setDraft((d) => ({ ...d, bankAccounts: d.bankAccounts.filter((_, j) => j !== i) }))}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setDraft((d) => ({ ...d, bankAccounts: [...d.bankAccounts, { bank: "", number: "", holder: "" }] }))}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Tambah rekening
            </Button>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={save}>Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
