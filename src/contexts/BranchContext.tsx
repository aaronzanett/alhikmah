import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { GLOBAL_ROLES } from "@/types/auth";
import { useStore } from "@/lib/store";
import { branchStore } from "@/data/schoolData";

export const ALL_BRANCHES = "all";

interface BranchContextValue {
  /** Active branch key, or "all" (global roles only). */
  branch: string;
  /** True when the user may switch branches (Super Admin). */
  isGlobal: boolean;
  setBranch: (branch: string) => void;
  branches: { key: string; name: string; status: string }[];
  /** Human label for the active scope. */
  label: string;
  /** Filter rows to the active branch. Rows without a branch value are kept only for global scope. */
  scope: <T>(rows: T[], getBranch: (row: T) => string | undefined) => T[];
  /** Whether a row's branch is inside the active scope. */
  inScope: (branch: string | undefined) => boolean;
}

const BranchContext = createContext<BranchContextValue | undefined>(undefined);
const STORAGE_KEY = "active_branch";

export function BranchProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isGlobal = !!user && GLOBAL_ROLES.includes(user.role);

  const [selected, setSelected] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || ALL_BRANCHES;
    } catch {
      return ALL_BRANCHES;
    }
  });

  // Non-global users are always locked to their own branch.
  const branch = isGlobal ? selected : user?.branchId ?? "__none__";

  useEffect(() => {
    if (!isGlobal) return;
    try {
      localStorage.setItem(STORAGE_KEY, selected);
    } catch {
      /* ignore */
    }
  }, [isGlobal, selected]);

  const setBranch = useCallback((b: string) => {
    if (isGlobal) setSelected(b);
  }, [isGlobal]);

  const inScope = useCallback(
    (rowBranch: string | undefined) => branch === ALL_BRANCHES || rowBranch === branch,
    [branch],
  );

  const scope = useCallback(
    <T,>(rows: T[], getBranch: (row: T) => string | undefined) =>
      branch === ALL_BRANCHES ? rows : rows.filter((r) => getBranch(r) === branch),
    [branch],
  );

  const allBranches = useStore(branchStore);
  const value = useMemo<BranchContextValue>(() => {
    const found = allBranches.find((b) => b.key === branch);
    return {
      branch,
      isGlobal,
      setBranch,
      branches: allBranches.map((b) => ({ key: b.key, name: b.name, status: b.status })),
      label: branch === ALL_BRANCHES ? "Semua Cabang" : found?.name ?? branch,
      scope,
      inScope,
    };
  }, [branch, isGlobal, setBranch, scope, inScope, allBranches]);

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error("useBranch must be used within a BranchProvider");
  return ctx;
}
