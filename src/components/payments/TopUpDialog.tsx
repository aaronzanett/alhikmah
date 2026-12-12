import { useCallback, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaymentFlow } from "@/components/payments/PaymentFlow";
import { formatRupiah, parseRupiah } from "@/lib/finance";
import { OPEN_AMOUNT_LIMITS, type PaymentIntentView } from "@/lib/payments/channels";
import { cn } from "@/lib/utils";

interface TopUpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purpose: "savings" | "pocket_topup";
  /** NIS of the santri whose savings / pocket card is credited. */
  nis: string;
  title: string;
  description: string;
  quickAmounts: number[];
  /** Called once the gateway (or the treasurer, for manual transfers) confirms the payment. */
  onPaid: (intent: PaymentIntentView) => void;
}

/**
 * Wali chooses an amount, then pays it through the normal payment flow (/api/payments).
 * The balance is credited by the server only when the payment is confirmed, never by this dialog.
 */
export function TopUpDialog({ open, onOpenChange, purpose, nis, title, description, quickAmounts, onPaid }: TopUpDialogProps) {
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState<"amount" | "pay">("amount");
  const [locked, setLocked] = useState(false);
  const value = parseRupiah(amount);
  const tooLow = value > 0 && value < OPEN_AMOUNT_LIMITS.min;
  const tooHigh = value > OPEN_AMOUNT_LIMITS.max;
  const valid = value >= OPEN_AMOUNT_LIMITS.min && !tooHigh;

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setStep("amount");
      setAmount("");
      setLocked(false);
    }
  };
  const paid = useCallback(
    (intent: PaymentIntentView) => {
      onPaid(intent);
      onOpenChange(false);
      setStep("amount");
      setAmount("");
      setLocked(false);
    },
    [onPaid, onOpenChange],
  );

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {step === "pay" && locked
              ? "Selesaikan pembayaran. Saldo bertambah otomatis setelah pembayaran dikonfirmasi."
              : description}
          </DialogDescription>
        </DialogHeader>

        {step === "amount" ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="topup-amount">Jumlah (Rp)</Label>
              <Input
                id="topup-amount"
                inputMode="numeric"
                autoComplete="off"
                placeholder={`Min. ${formatRupiah(OPEN_AMOUNT_LIMITS.min)}`}
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
                className="text-lg font-semibold"
                aria-invalid={tooLow || tooHigh}
                aria-describedby="topup-amount-help"
              />
              <p id="topup-amount-help" className={cn("text-xs", tooLow || tooHigh ? "text-destructive" : "text-muted-foreground")}>
                {value > 0 ? `${formatRupiah(value)} · ` : ""}
                {tooHigh
                  ? `Maksimal ${formatRupiah(OPEN_AMOUNT_LIMITS.max)} per transaksi.`
                  : `Minimal ${formatRupiah(OPEN_AMOUNT_LIMITS.min)}, maksimal ${formatRupiah(OPEN_AMOUNT_LIMITS.max)}.`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {quickAmounts.map((a) => (
                <Button
                  key={a}
                  type="button"
                  variant={value === a ? "default" : "outline"}
                  size="sm"
                  className="text-xs"
                  aria-pressed={value === a}
                  onClick={() => setAmount(String(a))}
                >
                  {formatRupiah(a)}
                </Button>
              ))}
            </div>
            <Button className="w-full" disabled={!valid} onClick={() => setStep("pay")}>
              Pilih metode pembayaran
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {!locked && (
              <Button variant="ghost" size="sm" className="-ml-2 gap-1 text-xs" onClick={() => setStep("amount")}>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Ubah jumlah ({formatRupiah(value)})
              </Button>
            )}
            <PaymentFlow
              purpose={purpose}
              baseAmount={value}
              resolveReference={async () => ({ referenceId: nis, amount: value })}
              onPaid={paid}
              onActiveChange={setLocked}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
