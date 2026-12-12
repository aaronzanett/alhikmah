import { useCallback, useState } from "react";
import { CheckCircle2, CreditCard, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaymentFlow } from "@/components/payments/PaymentFlow";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/finance";

interface Found {
  id: string;
  studentName: string;
  program: string;
  status: string;
  paymentStatus: "Lunas" | "Belum Bayar";
  fee: number | null;
}

/**
 * "Sudah mendaftar tapi belum bayar?" — the guardian enters the registration number and their phone number,
 * then pays the fee with the normal payment flow. Works without an account.
 */
export function ContinuePaymentDialog({ open, onOpenChange, initialId = "" }: { open: boolean; onOpenChange: (open: boolean) => void; initialId?: string }) {
  const [regId, setRegId] = useState(initialId);
  const [phone, setPhone] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [paid, setPaid] = useState(false);

  const reset = () => {
    setFound(null);
    setError("");
    setPaid(false);
    setLocked(false);
  };
  const close = (next: boolean) => {
    if (!next && locked) return;
    onOpenChange(next);
    if (!next) {
      reset();
      setPhone("");
    }
  };

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    reset();
    try {
      const r = await api<{ registration: Found }>("/payments/registration-lookup", { body: { referenceId: regId, verify: phone } });
      setFound(r.registration);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tidak dapat memeriksa pendaftaran. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const onPaid = useCallback(() => {
    setPaid(true);
    setLocked(false);
  }, []);

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Lanjutkan pembayaran pendaftaran</DialogTitle>
          <DialogDescription>Masukkan nomor pendaftaran dan nomor HP wali yang diisi saat mendaftar.</DialogDescription>
        </DialogHeader>

        {!found && (
          <form className="space-y-3" onSubmit={lookup}>
            <div className="space-y-1.5">
              <Label htmlFor="cp-reg">Nomor pendaftaran</Label>
              <Input id="cp-reg" value={regId} onChange={(e) => setRegId(e.target.value)} placeholder="PSB-2026-0001" autoComplete="off" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-phone">Nomor HP wali</Label>
              <Input id="cp-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" required />
            </div>
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
            <Button type="submit" className="w-full gap-1.5" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
              Cari pendaftaran
            </Button>
          </form>
        )}

        {found && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/30 p-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Nomor</dt><dd className="font-mono font-semibold">{found.id}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Calon santri</dt><dd className="font-medium">{found.studentName}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Program</dt><dd>{found.program || "-"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Status</dt><dd>{found.status || "-"}</dd></div>
            </dl>

            {found.paymentStatus === "Lunas" || paid ? (
              <p className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Biaya pendaftaran sudah lunas. Terima kasih.
              </p>
            ) : found.fee === null || found.fee === 0 ? (
              <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                {found.fee === 0 ? "Program ini tidak memungut biaya pendaftaran." : "Biaya pendaftaran belum diatur panitia. Silakan hubungi panitia PSB."}
              </p>
            ) : (
              <>
                <p className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground"><CreditCard className="h-4 w-4" aria-hidden="true" />Biaya pendaftaran</span>
                  <span className="font-semibold">{formatRupiah(found.fee)}</span>
                </p>
                <PaymentFlow
                  purpose="registration"
                  baseAmount={found.fee}
                  resolveReference={async () => ({ referenceId: found.id, verify: phone })}
                  onPaid={onPaid}
                  onActiveChange={setLocked}
                />
              </>
            )}
            {!locked && (
              <Button variant="ghost" size="sm" className="w-full" onClick={reset}>
                Cari nomor lain
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
