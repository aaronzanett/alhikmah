import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { DEFAULT_PAGE_SIZE, useListFilter, usePagination } from "./use-list-controls";

const rows = Array.from({ length: 40 }, (_, i) => ({
  id: i + 1,
  name: `Santri ${i + 1}`,
  kelas: i % 2 ? "X-A" : "X-B",
  date: `2026-03-${String((i % 28) + 1).padStart(2, "0")}`,
  tags: i % 3 === 0 ? ["tahfidz", "osis"] : ["osis"],
}));

describe("usePagination", () => {
  it("defaults to 15 rows per page", () => {
    const { result } = renderHook(() => usePagination(rows));
    expect(DEFAULT_PAGE_SIZE).toBe(15);
    expect(result.current.pageRows).toHaveLength(15);
    expect(result.current).toMatchObject({ page: 1, totalPages: 3, total: 40, from: 1, to: 15 });
  });

  it("navigates and clamps pages", () => {
    const { result } = renderHook(() => usePagination(rows));
    act(() => result.current.setPage(3));
    expect(result.current).toMatchObject({ page: 3, from: 31, to: 40 });
    expect(result.current.pageRows).toHaveLength(10);
    act(() => result.current.setPage(99));
    expect(result.current.page).toBe(3);
  });

  it("changing page size returns to page 1", () => {
    const { result } = renderHook(() => usePagination(rows));
    act(() => result.current.setPage(2));
    act(() => result.current.setPageSize(30));
    expect(result.current).toMatchObject({ page: 1, totalPages: 2, to: 30 });
  });

  it("resets to page 1 when the filtered row count changes", () => {
    const { result, rerender } = renderHook(({ data }) => usePagination(data), { initialProps: { data: rows } });
    act(() => result.current.setPage(3));
    rerender({ data: rows.slice(0, 20) });
    expect(result.current.page).toBe(1);
  });

  it("handles an empty list", () => {
    const { result } = renderHook(() => usePagination([] as typeof rows));
    expect(result.current).toMatchObject({ page: 1, totalPages: 1, total: 0, from: 0, to: 0 });
  });
});

describe("useListFilter", () => {
  const config = {
    search: (r: (typeof rows)[number]) => r.name,
    filters: [
      { key: "kelas", label: "Kelas", get: (r: (typeof rows)[number]) => r.kelas },
      { key: "tag", label: "Tag", get: (r: (typeof rows)[number]) => r.tags },
    ],
    dateRange: { get: (r: (typeof rows)[number]) => r.date },
  };

  it("derives options from the data", () => {
    const { result } = renderHook(() => useListFilter(rows, config));
    expect(result.current.optionsFor("kelas").map((o) => o.value)).toEqual(["X-A", "X-B"]);
    expect(result.current.optionsFor("tag").map((o) => o.value)).toEqual(["osis", "tahfidz"]);
  });

  it("combines search, select, array and date filters", () => {
    const { result } = renderHook(() => useListFilter(rows, config));
    act(() => result.current.setValue("kelas", "X-A"));
    expect(result.current.filtered.every((r) => r.kelas === "X-A")).toBe(true);
    act(() => result.current.setValue("tag", "tahfidz"));
    expect(result.current.filtered.every((r) => r.tags.includes("tahfidz") && r.kelas === "X-A")).toBe(true);
    act(() => {
      result.current.setDateFrom("2026-03-05");
      result.current.setDateTo("2026-03-20");
    });
    expect(result.current.filtered.every((r) => r.date >= "2026-03-05" && r.date <= "2026-03-20")).toBe(true);
    act(() => result.current.setSearch("santri 1"));
    expect(result.current.filtered.every((r) => r.name.toLowerCase().includes("santri 1"))).toBe(true);
    expect(result.current.activeCount).toBe(5);
  });

  it("reset clears everything", () => {
    const { result } = renderHook(() => useListFilter(rows, config));
    act(() => {
      result.current.setValue("kelas", "X-B");
      result.current.setSearch("x");
    });
    act(() => result.current.reset());
    expect(result.current.filtered).toHaveLength(40);
    expect(result.current.activeCount).toBe(0);
  });
});
