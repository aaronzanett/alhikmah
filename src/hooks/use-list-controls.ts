import { useEffect, useMemo, useState } from "react";

/** Every paginated list in the app starts at 15 rows per page. */
export const DEFAULT_PAGE_SIZE = 15;
export const PAGE_SIZE_OPTIONS = [15, 30, 50, 100];

export interface PaginationState<T> {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
  /** 1-based index of the first/last row on the current page (0 when empty). */
  from: number;
  to: number;
  pageRows: T[];
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
}

/**
 * Client-side pagination. The page resets to 1 whenever the number of rows
 * changes (i.e. a filter or search was applied) so users never land on an empty page.
 */
export function usePagination<T>(rows: T[], initialPageSize = DEFAULT_PAGE_SIZE): PaginationState<T> {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeRaw] = useState(initialPageSize);

  useEffect(() => {
    setPage(1);
  }, [rows.length]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const pageRows = useMemo(() => rows.slice((current - 1) * pageSize, current * pageSize), [rows, current, pageSize]);

  return {
    page: current,
    pageSize,
    totalPages,
    total: rows.length,
    from: rows.length ? (current - 1) * pageSize + 1 : 0,
    to: Math.min(current * pageSize, rows.length),
    pageRows,
    setPage: (p) => setPage(Math.min(Math.max(1, p), totalPages)),
    setPageSize: (size) => {
      setPageSizeRaw(size);
      setPage(1);
    },
  };
}

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterDef<T> {
  key: string;
  label: string;
  /** Value of this row for the filter. Arrays match if any element matches. */
  get: (row: T) => string | number | boolean | null | undefined | string[];
  /** Fixed options; when omitted they are derived from the unique values in the data. */
  options?: FilterOption[];
}

export interface DateRangeDef<T> {
  label?: string;
  /** ISO date or datetime of the row; compared on the YYYY-MM-DD part. */
  get: (row: T) => string | null | undefined;
}

export interface ListFilterConfig<T> {
  /** Start searched with the page address's ?q= (the page's main list only). */
  urlSearch?: boolean;
  /** Text searched by the search box (lower-cased internally). Omit to hide the search box. */
  search?: (row: T) => string;
  searchPlaceholder?: string;
  filters?: FilterDef<T>[];
  dateRange?: DateRangeDef<T>;
}

export interface ListFilterState<T> {
  filtered: T[];
  search: string;
  setSearch: (v: string) => void;
  values: Record<string, string>;
  setValue: (key: string, value: string) => void;
  dateFrom: string;
  dateTo: string;
  setDateFrom: (v: string) => void;
  setDateTo: (v: string) => void;
  /** Options per filter key (explicit or derived from the data). */
  optionsFor: (key: string) => FilterOption[];
  activeCount: number;
  reset: () => void;
  config: ListFilterConfig<T>;
}

const ALL = "all";

function asList(v: ReturnType<FilterDef<unknown>["get"]>): string[] {
  if (v === null || v === undefined || v === "") return [];
  return Array.isArray(v) ? v.map(String) : [String(v)];
}

/** Search + select filters + optional date range, with options derived from the page's own data. */
export function useListFilter<T>(rows: T[], config: ListFilterConfig<T>): ListFilterState<T> {
  // A link from another page (e.g. a santri's detail → /savings?q=<NIS>) starts the list already searched.
  const [search, setSearch] = useState(() => (config.search && config.urlSearch && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("q") ?? "" : ""));
  const [values, setValues] = useState<Record<string, string>>({});
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const derived = useMemo(() => {
    const out: Record<string, FilterOption[]> = {};
    for (const f of config.filters ?? []) {
      if (f.options) {
        out[f.key] = f.options;
        continue;
      }
      const set = new Set<string>();
      rows.forEach((r) => asList(f.get(r)).forEach((v) => set.add(v)));
      out[f.key] = [...set].sort((a, b) => a.localeCompare(b, "id", { numeric: true })).map((v) => ({ value: v, label: v }));
    }
    return out;
  }, [rows, config.filters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && config.search && !config.search(r).toLowerCase().includes(q)) return false;
      for (const f of config.filters ?? []) {
        const v = values[f.key];
        if (v && v !== ALL && !asList(f.get(r)).includes(v)) return false;
      }
      if (config.dateRange && (dateFrom || dateTo)) {
        const d = (config.dateRange.get(r) ?? "").slice(0, 10);
        if (!d) return false;
        if (dateFrom && d < dateFrom) return false;
        if (dateTo && d > dateTo) return false;
      }
      return true;
    });
  }, [rows, search, values, dateFrom, dateTo, config]);

  const activeCount =
    (search.trim() ? 1 : 0) +
    Object.values(values).filter((v) => v && v !== ALL).length +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  return {
    filtered,
    search,
    setSearch,
    values,
    setValue: (key, value) => setValues((prev) => ({ ...prev, [key]: value })),
    dateFrom,
    dateTo,
    setDateFrom,
    setDateTo,
    optionsFor: (key) => derived[key] ?? [],
    activeCount,
    reset: () => {
      setSearch("");
      setValues({});
      setDateFrom("");
      setDateTo("");
    },
    config,
  };
}
