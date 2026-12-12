import { ChevronLeft, ChevronRight, Filter, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { PAGE_SIZE_OPTIONS, type ListFilterState, type PaginationState } from "@/hooks/use-list-controls";

/** Page numbers with ellipses: 1 … 4 5 [6] 7 8 … 20 */
function pageWindow(page: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/** Shared pagination footer. Shown on every list, even when it fits on one page, so the row count is always visible. */
export function Paginator<T>({ state, className, unit = "data", compact = false }: { state: PaginationState<T>; className?: string; unit?: string; compact?: boolean }) {
  const { page, totalPages, total, from, to, pageSize, setPage, setPageSize } = state;
  return (
    <div className={cn("flex flex-col items-center justify-between gap-2 px-4 py-3 border-t text-xs text-muted-foreground", !compact && "sm:flex-row", className)}>
      <div className="flex items-center gap-3">
        <span aria-live="polite">{total ? `Menampilkan ${from}–${to} dari ${total} ${unit}` : `Tidak ada ${unit}`}</span>
        <div className="flex items-center gap-1.5">
          <span className="text-muted-foreground/70">Baris:</span>
          <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
            <SelectTrigger className="h-7 w-[70px] text-xs" aria-label="Baris per halaman"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((s) => <SelectItem key={s} value={String(s)}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <nav className="flex items-center gap-1" aria-label="Halaman">
        <button className="p-1 rounded hover:bg-muted disabled:opacity-30" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Halaman sebelumnya">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pageWindow(page, totalPages).map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-1">…</span>
          ) : (
            <button
              key={p}
              onClick={() => setPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn("min-w-7 px-2 py-1 rounded", p === page ? "bg-primary text-primary-foreground font-medium" : "hover:bg-muted")}
            >
              {p}
            </button>
          ),
        )}
        <button className="p-1 rounded hover:bg-muted disabled:opacity-30" onClick={() => setPage(page + 1)} disabled={page >= totalPages} aria-label="Halaman berikutnya">
          <ChevronRight className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}

/** Search box + select filters + date range, built from a `useListFilter` config. */
export function FilterBar<T>({ state, className, children }: { state: ListFilterState<T>; className?: string; children?: React.ReactNode }) {
  const { config } = state;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {config.search && (
        <div className="relative w-full sm:w-60">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="search"
            value={state.search}
            onChange={(e) => state.setSearch(e.target.value)}
            placeholder={config.searchPlaceholder ?? "Cari..."}
            aria-label={config.searchPlaceholder ?? "Cari"}
            className="w-full rounded-lg border bg-card pl-8 pr-3 h-9 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      )}
      {(config.filters?.length ?? 0) > 0 && <Filter className="h-4 w-4 text-muted-foreground hidden sm:block" aria-hidden />}
      {config.filters?.map((f) => (
        <Select key={f.key} value={state.values[f.key] || "all"} onValueChange={(v) => state.setValue(f.key, v)}>
          <SelectTrigger className="h-9 w-auto min-w-[130px] text-xs" aria-label={f.label}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua {f.label}</SelectItem>
            {state.optionsFor(f.key).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      ))}
      {config.dateRange && (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{config.dateRange.label ?? "Tanggal"}</span>
          <Input type="date" className="h-9 w-[140px] text-xs" value={state.dateFrom} onChange={(e) => state.setDateFrom(e.target.value)} aria-label="Dari tanggal" />
          <span className="text-muted-foreground text-xs">–</span>
          <Input type="date" className="h-9 w-[140px] text-xs" value={state.dateTo} min={state.dateFrom || undefined} onChange={(e) => state.setDateTo(e.target.value)} aria-label="Sampai tanggal" />
        </div>
      )}
      {children}
      {state.activeCount > 0 && (
        <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={state.reset}>
          <X className="h-3.5 w-3.5 mr-1" />Reset ({state.activeCount})
        </Button>
      )}
    </div>
  );
}
