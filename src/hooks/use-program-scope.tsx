import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { programScopeLabel, programStore, programTitle } from "@/data/programsData";
import type { CrudColumn, CrudFilter, CrudFormField } from "@/components/CrudPage";

/** True when a record limited to `ids` (empty = every program) applies to `programId`. */
export function appliesToProgram(ids: unknown, programId: string | undefined) {
  const list = Array.isArray(ids) ? ids.map(String) : [];
  return !programId || list.length === 0 || list.includes(programId);
}

/**
 * Per-program settings for admin data pages (subjects, classes, rooms): the programs that take
 * registrations, plus a ready-made column, filter and form field for a `programs` list.
 */
export function useProgramScope() {
  const programs = useStore(programStore);
  return useMemo(() => {
    const options = programs
      .filter((p) => p.admission !== "none" && p.status !== "Nonaktif")
      .sort((a, b) => a.order - b.order)
      .map((p) => ({ value: p.id, label: p.title }));
    const titleOf = (id: string) => programTitle(programs, id);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const column = <T extends Record<string, any>>(key = "programs", label = "Program"): CrudColumn<T> => ({
      key: key as keyof T & string,
      label,
      render: (val) => {
        const list = Array.isArray(val) ? val : [];
        return (
          <span className={list.length ? "text-xs text-foreground" : "text-xs text-muted-foreground"}>
            {programScopeLabel(list, titleOf)}
          </span>
        );
      },
    });
    const filter = (key = "programs", label = "Program"): CrudFilter => ({
      key,
      label,
      options,
      match: (item, value) => appliesToProgram(item[key], value),
    });
    const field = (key = "programs", label = "Berlaku untuk program", hint?: string): CrudFormField => ({
      key,
      label,
      type: "multi",
      options,
      allLabel: "Semua program",
      hint: hint ?? "Kosongkan pilihan (Semua program) bila berlaku umum.",
    });
    return { options, titleOf, column, filter, field };
  }, [programs]);
}
