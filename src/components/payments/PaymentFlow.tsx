import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle, Building2, CheckCircle2, Clock, Copy, ExternalLink, FlaskConical, Landmark, Loader2, QrCode, RefreshCw, Store, Wallet, XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/contexts/AuthContext";
import { ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/finance";
import { chargeAmounts } from "@/lib/payments/amounts";
import {
  channelByCode, isFinalStatus, PAYMENT_STATUS_LABELS, PAYMENT_TYPE_LABELS, PAYMENT_TYPE_ORDER,
  type PaymentChannelType, type PaymentIntentView, type PaymentPurpose,
} from "@/lib/payments/channels";
import {
  cancelPaymentIntent, confirmManualTransfer, createPaymentIntent, simulatePayment, usePaymentConfig, usePaymentIntent,
} from "@/lib/payments/client";
import { cn } from "@/lib/utils";

const TYPE_ICONS: Record<PaymentChannelType, React.ElementType> = {
  va: Building2,
  qris: QrCode,
  ewallet: Wallet,
  retail: Store,
  transfer: Landmark,
};

export interface PaymentFlowProps {
  purpose: PaymentPurpose;
  /** Base amount as shown before the server confirms it (Rupiah). */
  baseAmount: number;
  /**
   * Called when the payer starts the payment. Returns the record to pay (and, for registrations,
   * the guardian's phone number; for savings / top-ups, the chosen amount), or null to stop. Lets the registration form save the form first.
   */
  resolveReference: () => Promise<{ referenceId: string; verify?: string; amount?: number } | null>;
  onPaid: (intent: PaymentIntentView) => void;
  /** Reports whether a payment is in progress (to lock the surrounding navigation). */
  onActiveChange?: (active: boolean) => void;
  className?: string;
}

/**
 * Choose a channel → get VA number / QR / payment code → wait for the gateway to confirm.
 * Provider-agnostic: everything comes from /api/payments.
 */
export function PaymentFlow({ purpose, baseAmount, resolveReference, onPaid, onActiveChange, className }: PaymentFlowProps) {
  const { toast } = useToast();
  const { config, error: configError } = usePaymentConfig();
  const [method, setMethod] = useState("");
  const [starting, setStarting] = useState(false);
  const [created, setCreated] = useState<PaymentIntentView | null>(null);
  const { intent, setIntent, refresh } = usePaymentIntent(created);
  const paidReported = useRef(false);

  const grouped = useMemo(
    () => PAYMENT_TYPE_ORDER.map((type) => ({ type, channels: (config?.channels ?? []).filter((c) => c.type === type) })).filter((g) => g.channels.length),
    [config],
  );
  const chosen = channelByCode(method);
  const preview = chargeAmounts(baseAmount, { payerPaysFee: config?.payerPaysFee ?? true, manual: chosen?.type === "transfer" });

  useEffect(() => {
    onActiveChange?.(!!intent && !isFinalStatus(intent.status));
  }, [intent, onActiveChange]);

  useEffect(() => {
    if (intent?.status === "paid" && !paidReported.current) {
      paidReported.current = true;
      onPaid(intent);
    }
  }, [intent, onPaid]);

  const showError = (e: unknown, title = "Pembayaran belum dapat diproses") =>
    toast({ title, description: e instanceof ApiError ? e.message : "Terjadi kesalahan. Coba lagi.", variant: "destructive" });

  const start = async () => {
    if (!method) return;
    setStarting(true);
    try {
      const ref = await resolveReference();
      if (!ref) return;
      setCreated(await createPaymentIntent({ purpose, method, ...ref }));
    } catch (e) {
      showError(e);
    } finally {
      setStarting(false);
    }
  };

  const changeMethod = async () => {
    if (intent && intent.status === "pending") {
      try {
        await cancelPaymentIntent(intent.id);
      } catch (e) {
        showError(e, "Gagal membatalkan pembayaran");
        return;
      }
    }
    setCreated(null);
    setIntent(null);
  };

  if (configError) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        Layanan pembayaran tidak dapat dimuat: {configError}
      </div>
    );
  }
  if (!config) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Memuat metode pembayaran…
      </div>
    );
  }

  if (intent) {
    return (
      <PaymentInstructionsPanel
        intent={intent}
        sandbox={config.sandbox}
        onRefresh={refresh}
        onChangeMethod={changeMethod}
        onUpdate={setIntent}
        onError={showError}
        className={className}
      />
    );
  }

  return (
    <div className={cn("space-y-5", className)}>
      {config.sandbox && <SandboxNote />}
      {grouped.length === 0 && (
        <p className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
          Belum ada metode pembayaran yang aktif. Hubungi panitia/bendahara pondok.
        </p>
      )}
      <div role="radiogroup" aria-label="Metode pembayaran" className="space-y-4">
        {grouped.map(({ type, channels }) => {
          const Icon = TYPE_ICONS[type];
          return (
            <fieldset key={type} className="space-y-2">
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{PAYMENT_TYPE_LABELS[type]}</legend>
              <div className={cn("grid gap-2", type === "qris" || type === "transfer" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3")}>
                {channels.map((c) => {
                  const active = method === c.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setMethod(c.code)}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:border-primary/50 hover:bg-muted/30",
                      )}
                    >
                      <Icon className={cn("h-5 w-5 shrink-0", active ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
                      <span className="text-sm font-medium text-foreground">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      <AmountSummary base={preview.base} fee={preview.fee} total={preview.total} note={chosen ? undefined : "Biaya layanan dihitung setelah metode dipilih."} />

      <Button onClick={start} disabled={!method || starting} className="w-full gap-2 sm:w-auto">
        {starting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wallet className="h-4 w-4" aria-hidden="true" />}
        {starting ? "Menyiapkan pembayaran…" : "Lanjutkan pembayaran"}
      </Button>
    </div>
  );
}

function SandboxNote() {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        <strong>Mode sandbox.</strong> Gateway pembayaran belum terhubung, sehingga tidak ada uang yang ditarik. Nomor VA dan kode QR hanya contoh;
        gunakan tombol simulasi untuk mencoba alurnya.
      </p>
    </div>
  );
}

function AmountSummary({ base, fee, total, note }: { base: number; fee: number; total: number; note?: string }) {
  return (
    <dl className="rounded-xl border bg-muted/30 p-4 text-sm">
      <div className="flex justify-between py-1">
        <dt className="text-muted-foreground">Jumlah tagihan</dt>
        <dd className="font-medium tabular-nums">{formatRupiah(base)}</dd>
      </div>
      <div className="flex justify-between py-1">
        <dt className="text-muted-foreground">Biaya layanan</dt>
        <dd className="tabular-nums">{fee ? formatRupiah(fee) : "Gratis"}</dd>
      </div>
      <div className="mt-1 flex justify-between border-t pt-2">
        <dt className="font-semibold">Total dibayar</dt>
        <dd className="text-lg font-bold tabular-nums text-primary">{formatRupiah(total)}</dd>
      </div>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </dl>
  );
}

function useCountdown(iso: string, active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return { ms, label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` };
}

function CopyField({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const { toast } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Disalin", description: `${label} disalin ke clipboard.` });
    } catch {
      toast({ title: "Tidak dapat menyalin", description: "Salin secara manual.", variant: "destructive" });
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className={cn("truncate text-base font-semibold text-foreground", mono && "font-mono tracking-wider")}>{value}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={copy} className="h-9 shrink-0 gap-1.5" aria-label={`Salin ${label}`}>
        <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Salin
      </Button>
    </div>
  );
}

const STATUS_STYLE: Record<PaymentIntentView["status"], { icon: React.ElementType; tone: string }> = {
  pending: { icon: Clock, tone: "border-primary/30 bg-primary/5 text-primary" },
  review: { icon: Clock, tone: "border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200" },
  paid: { icon: CheckCircle2, tone: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200" },
  failed: { icon: XCircle, tone: "border-destructive/30 bg-destructive/5 text-destructive" },
  expired: { icon: AlertTriangle, tone: "border-destructive/30 bg-destructive/5 text-destructive" },
  cancelled: { icon: XCircle, tone: "border-muted bg-muted/40 text-muted-foreground" },
};

function PaymentInstructionsPanel({
  intent, sandbox, onRefresh, onChangeMethod, onUpdate, onError, className,
}: {
  intent: PaymentIntentView;
  sandbox: boolean;
  onRefresh: () => Promise<void>;
  onChangeMethod: () => void;
  onUpdate: (i: PaymentIntentView) => void;
  onError: (e: unknown, title?: string) => void;
  className?: string;
}) {
  // The server allows simulation on a live server only for treasurers; elsewhere it is a development aid.
  const { can } = usePermissions();
  const canSimulate = import.meta.env.DEV || can("payments.manage");
  const [busy, setBusy] = useState<string | null>(null);
  const channel = channelByCode(intent.method);
  const ins = intent.instructions;
  const open = intent.status === "pending";
  const countdown = useCountdown(intent.expiresAt, open);
  const style = STATUS_STYLE[intent.status];
  const StatusIcon = style.icon;

  const run = async (key: string, fn: () => Promise<PaymentIntentView | void>) => {
    setBusy(key);
    try {
      const next = await fn();
      if (next) onUpdate(next);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={cn("space-y-5", className)}>
      <div role="status" aria-live="polite" className={cn("flex items-center gap-3 rounded-xl border p-4", style.tone)}>
        <StatusIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{PAYMENT_STATUS_LABELS[intent.status]}</p>
          <p className="text-xs opacity-80">
            {intent.status === "pending" && <>Bayar sebelum batas waktu · sisa <span className="font-mono tabular-nums">{countdown.label}</span></>}
            {intent.status === "review" && "Bendahara akan mencocokkan transfer Anda dengan mutasi rekening."}
            {intent.status === "paid" && "Terima kasih, pembayaran sudah kami terima."}
            {intent.status === "expired" && "Batas waktu pembayaran habis. Silakan buat pembayaran baru."}
            {intent.status === "failed" && "Pembayaran ditolak oleh penyedia. Coba lagi atau pilih metode lain."}
            {intent.status === "cancelled" && "Pembayaran ini dibatalkan."}
          </p>
        </div>
        {(intent.status === "pending" || intent.status === "review") && (
          <Button type="button" variant="ghost" size="sm" onClick={() => run("refresh", onRefresh)} className="h-9 gap-1.5" aria-label="Periksa status pembayaran">
            <RefreshCw className={cn("h-3.5 w-3.5", busy === "refresh" && "animate-spin")} aria-hidden="true" /> Cek status
          </Button>
        )}
      </div>

      <AmountSummary base={intent.base} fee={intent.fee} total={intent.total} />

      {open && (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">{channel?.label ?? intent.method}</p>
            <p className="font-mono text-[11px] text-muted-foreground">{intent.orderId}</p>
          </div>

          {ins.vaNumber && <CopyField label={`Nomor Virtual Account ${ins.bankName ?? ""}`.trim()} value={ins.vaNumber} />}
          {ins.paymentCode && <CopyField label="Kode pembayaran" value={ins.paymentCode} />}
          {ins.accounts?.map((a) => (
            <div key={a.number} className="space-y-1">
              <CopyField label={`${a.bank} · a.n. ${a.holder}`} value={a.number} />
            </div>
          ))}
          {ins.accounts && <CopyField label="Kode berita transfer" value={intent.orderId} />}
          {ins.qrString && (
            <div className="flex flex-col items-center gap-2 py-2">
              <div className="rounded-xl border bg-white p-3">
                <QRCodeSVG value={ins.qrString} size={196} level="M" marginSize={0} title={`QRIS ${formatRupiah(intent.total)}`} />
              </div>
              <p className="text-xs text-muted-foreground">Pindai dengan aplikasi pembayaran yang mendukung QRIS</p>
            </div>
          )}
          {(ins.deeplink || ins.checkoutUrl) && (
            <Button asChild variant="outline" className="w-full gap-2">
              <a href={ins.checkoutUrl ?? ins.deeplink} target={ins.checkoutUrl ? "_blank" : undefined} rel="noreferrer">
                <ExternalLink className="h-4 w-4" aria-hidden="true" /> Buka {channel?.label ?? "halaman pembayaran"}
              </a>
            </Button>
          )}

          {ins.steps.length > 0 && (
            <ol className="list-decimal space-y-1 pl-5 pt-1 text-sm text-muted-foreground">
              {ins.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {open && intent.channelType === "transfer" && (
          <Button type="button" onClick={() => run("confirm", () => confirmManualTransfer(intent.id))} disabled={!!busy} className="gap-1.5">
            {busy === "confirm" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            Saya sudah transfer
          </Button>
        )}
        {(open || intent.status === "failed" || intent.status === "expired" || intent.status === "cancelled") && (
          <Button type="button" variant="outline" onClick={onChangeMethod} disabled={!!busy}>
            {open ? "Ganti metode" : "Buat pembayaran baru"}
          </Button>
        )}
      </div>

      {sandbox && canSimulate && open && intent.channelType !== "transfer" && (
        <div className="space-y-2 rounded-xl border border-dashed border-amber-400 bg-amber-50/60 p-3 dark:bg-amber-500/5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" /> Simulasi gateway (sandbox)
          </p>
          <div className="flex flex-wrap gap-2">
            {(["paid", "failed", "expired"] as const).map((r) => (
              <Button key={r} type="button" size="sm" variant={r === "paid" ? "default" : "outline"} disabled={!!busy} onClick={() => run(r, () => simulatePayment(intent.id, r))}>
                {busy === r && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {r === "paid" ? "Bayar berhasil" : r === "failed" ? "Gagal" : "Kedaluwarsa"}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
