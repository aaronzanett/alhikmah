import { Copy, Landmark } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { formatRupiah } from "@/lib/finance";
import { virtualAccountStore } from "@/data/admissionData";
import { cn } from "@/lib/utils";

/** "1234 5678 9012 3456": easier to read off a screen and type into a banking app. */
const grouped = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

/**
 * The santri's permanent virtual account (created when they were accepted). Any transfer to it pays their oldest
 * unpaid bills; what is left waits as credit for the next bill. Shows nothing for santri without one.
 */
export function VirtualAccountCard({ nis, className }: { nis?: string; className?: string }) {
  const va = useStore(virtualAccountStore).find((v) => v.nis === nis);
  if (!va) return null;
  const copy = () => navigator.clipboard.writeText(va.vaNumber).then(() => toast.success("Nomor VA disalin"), () => toast.error("Tidak dapat menyalin"));
  return (
    <section aria-label="Virtual Account" className={cn("rounded-xl border bg-card p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary sm:flex">
            <Landmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">Virtual Account {va.bankName} · a.n. {va.student}</p>
            <p className="whitespace-nowrap font-mono text-base font-bold tracking-wide sm:text-lg">{grouped(va.vaNumber)}</p>
          </div>
        </div>
        <button type="button" onClick={copy} className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium hover:bg-muted" aria-label="Salin nomor Virtual Account">
          <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Salin
        </button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Transfer berapa pun ke nomor ini dari bank mana saja. Pembayaran otomatis melunasi tagihan yang paling lama lebih dulu.
        {va.credit > 0 && <> Saldo tersimpan <strong className="text-foreground">{formatRupiah(va.credit)}</strong> dipakai untuk tagihan berikutnya.</>}
      </p>
    </section>
  );
}
