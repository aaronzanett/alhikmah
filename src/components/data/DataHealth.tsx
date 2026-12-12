import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { retryFailedStores, useDataHealth } from "@/lib/store";

/**
 * Shown in place of an empty list: tells "still loading" and "could not load" apart from "there is no data".
 * Returns null when everything on screen has loaded, so the caller shows its own empty message.
 */
export function LoadStateMessage({ compact = false }: { compact?: boolean }) {
  const { loading, failed } = useDataHealth();
  if (failed.length) {
    return (
      <div role="alert" className={`flex flex-col items-center justify-center gap-2 text-center ${compact ? "py-6" : "py-10"} px-4`}>
        <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Data gagal dimuat dari server</p>
        <p className="text-xs text-muted-foreground">Periksa koneksi internet, lalu coba lagi.</p>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={retryFailedStores}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Coba lagi
        </Button>
      </div>
    );
  }
  if (loading.length) {
    return (
      <div role="status" className={`flex items-center justify-center gap-2 text-sm text-muted-foreground ${compact ? "py-6" : "py-10"}`}>
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Memuat data…
      </div>
    );
  }
  return null;
}

/** Thin bar at the top of a layout when some data on the page could not be loaded. */
export function DataHealthBanner() {
  const { failed } = useDataHealth();
  if (!failed.length) return null;
  return (
    <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
      <span className="flex items-center gap-1.5">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Sebagian data gagal dimuat dari server, sehingga yang tampil mungkin tidak lengkap.
      </span>
      <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={retryFailedStores}>
        <RefreshCw className="h-3 w-3" aria-hidden="true" /> Coba lagi
      </Button>
    </div>
  );
}
