/**
 * Small layout primitives shared by the pesantren modules. They mirror the
 * existing visual language (rounded-xl cards, muted borders, bilingual titles).
 */
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { LoadStateMessage } from "@/components/data/DataHealth";
import { useDataHealth } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DEFAULT_PAGE_SIZE, useListFilter, usePagination, type ListFilterConfig } from "@/hooks/use-list-controls";
import { FilterBar, Paginator } from "@/components/data/ListControls";

export function PageShell({ title, subtitle, actions, children }: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-foreground">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </motion.div>
  );
}

const toneStyles = {
  primary: "bg-primary/10 text-primary",
  success: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  warning: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  danger: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  info: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  muted: "bg-muted text-muted-foreground",
} as const;

export type Tone = keyof typeof toneStyles;

export function MiniStat({ icon: Icon, label, value, hint, tone = "primary" }: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <div className="bg-card border rounded-xl p-4 flex items-center gap-3 min-w-0">
      <div className={cn("h-10 w-10 rounded-lg flex items-center justify-center shrink-0", toneStyles[tone])}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-bold text-foreground leading-tight truncate">{value}</p>
        <p className="text-[11px] text-muted-foreground truncate">{label}</p>
        {hint && <p className="text-[10px] text-muted-foreground/80 truncate">{hint}</p>}
      </div>
    </div>
  );
}

export function Pill({ tone = "muted", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap", toneStyles[tone], className)}>
      {children}
    </span>
  );
}

export function Section({ title, description, actions, children, className, bodyClassName }: {
  title?: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("bg-card border rounded-xl shadow-card overflow-hidden", className)}>
      {(title || actions) && (
        <div className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2">
          <div>
            {title && <h3 className="text-sm font-semibold text-foreground">{title}</h3>}
            {description && <p className="text-[11px] text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function EmptyState({ title = "Belum ada data", hint, icon: Icon = Inbox }: { title?: string; hint?: string; icon?: LucideIcon }) {
  const { loading, failed } = useDataHealth();
  if (loading.length || failed.length) return <LoadStateMessage />;
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 gap-2">
      <div className="h-11 w-11 rounded-full bg-muted flex items-center justify-center">
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      {hint && <p className="text-xs text-muted-foreground max-w-sm">{hint}</p>}
    </div>
  );
}

/**
 * Lightweight table for custom module pages (CrudPage covers full CRUD lists).
 * Paginated by default (15 rows); pass `paginate={false}` only for fixed, tiny reference tables.
 */
export interface SimpleTableProps<T> {
  rows: T[];
  columns: { header: string; cell: (row: T) => React.ReactNode; className?: string }[];
  rowKey: (row: T) => string;
  empty?: React.ReactNode;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  paginate?: boolean;
  pageSize?: number;
  unit?: string;
}

export function SimpleTable<T>({ rows, columns, rowKey, empty, onRowClick, rowClassName, paginate = true, pageSize = DEFAULT_PAGE_SIZE, unit }: SimpleTableProps<T>) {
  const pager = usePagination(rows, pageSize);
  if (rows.length === 0) return <>{empty ?? <EmptyState />}</>;
  const visible = paginate ? pager.pageRows : rows;
  return (
    <>
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/30">
            {columns.map((c) => (
              <th key={c.header} className={cn("text-left px-4 py-2.5 font-semibold text-foreground text-[11px] uppercase tracking-wider whitespace-nowrap", c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => (
            <tr
              key={rowKey(r)}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={cn(
                "border-b last:border-0 hover:bg-muted/20 transition-colors",
                onRowClick && "cursor-pointer",
                rowClassName?.(r),
              )}
            >
              {columns.map((c) => (
                <td key={c.header} className={cn("px-4 py-2.5 align-middle", c.className)}>{c.cell(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {paginate && <Paginator state={pager} unit={unit} />}
    </>
  );
}

export interface PagedListProps<T> {
  rows: T[];
  /** Stable key per row; defaults to the row position when records have no id. */
  rowKey?: (row: T) => string;
  render: (row: T) => React.ReactNode;
  empty?: React.ReactNode;
  pageSize?: number;
  /** Container classes; defaults to a divided vertical list. Pass grid classes for card grids. */
  className?: string;
  unit?: string;
}

/** Paginated card/row list (for non-tabular lists such as portal feeds or card grids). */
export function PagedList<T>({ rows, rowKey, render, empty, pageSize = DEFAULT_PAGE_SIZE, className = "divide-y", unit }: PagedListProps<T>) {
  const pager = usePagination(rows, pageSize);
  if (rows.length === 0) return <>{empty ?? <EmptyState />}</>;
  return (
    <>
      <div className={className}>
        {pager.pageRows.map((r, i) => <div key={rowKey ? rowKey(r) : pager.from + i}>{render(r)}</div>)}
      </div>
      <Paginator state={pager} unit={unit} />
    </>
  );
}

export function ProgressBar({ value, tone = "primary", className }: { value: number; tone?: "primary" | "success" | "warning" | "danger"; className?: string }) {
  const bar = { primary: "bg-primary", success: "bg-green-500", warning: "bg-amber-500", danger: "bg-red-500" }[tone];
  return (
    <div className={cn("h-2 w-full rounded-full bg-muted overflow-hidden", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full sm:w-64 rounded-lg border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
    />
  );
}

function FilterHeader<T>({ state, extra }: { state: ReturnType<typeof useListFilter<T>>; extra?: React.ReactNode }) {
  return (
    <div className="px-4 py-3 border-b bg-muted/10">
      <FilterBar state={state}>{extra}</FilterBar>
    </div>
  );
}

/** Filter bar + paginated table. Filter options are derived from the rows given to this table. */
export function DataTable<T>({ filter, filterExtra, ...table }: SimpleTableProps<T> & { filter: ListFilterConfig<T>; filterExtra?: React.ReactNode }) {
  const state = useListFilter(table.rows, filter);
  return (
    <>
      <FilterHeader state={state} extra={filterExtra} />
      <SimpleTable {...table} rows={state.filtered} empty={table.rows.length && !state.filtered.length ? <EmptyState title="Tidak ada data yang cocok" hint="Ubah atau reset filter." /> : table.empty} />
    </>
  );
}

/** Filter bar + paginated list / card grid. */
export function DataList<T>({ filter, filterExtra, bare, ...list }: PagedListProps<T> & { filter: ListFilterConfig<T>; filterExtra?: React.ReactNode; bare?: boolean }) {
  const state = useListFilter(list.rows, filter);
  const empty = list.rows.length && !state.filtered.length ? <EmptyState title="Tidak ada data yang cocok" hint="Ubah atau reset filter." /> : list.empty;
  return (
    <>
      {bare ? <FilterBar state={state} className="mb-3">{filterExtra}</FilterBar> : <FilterHeader state={state} extra={filterExtra} />}
      <PagedList {...list} rows={state.filtered} empty={empty} />
    </>
  );
}
