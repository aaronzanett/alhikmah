import { useMemo, useState } from "react";
import { BedDouble, BookOpen, GraduationCap, Layers, X } from "lucide-react";
import { useBranch } from "@/contexts/BranchContext";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { tierOfClass } from "@/lib/educationTiers";
import { educationTierStore } from "@/data/admissionData";
import { roomStore } from "@/data/schoolData";
import type { StudentRecord } from "@/data/studentStore";

export type GroupBy = "class" | "room" | "program" | "tier";

const MODES: { id: GroupBy; label: string; icon: typeof Layers }[] = [
  { id: "class", label: "Kelas", icon: BookOpen },
  { id: "room", label: "Asrama", icon: BedDouble },
  { id: "program", label: "Program", icon: GraduationCap },
  { id: "tier", label: "Jenjang", icon: Layers },
];

interface Group {
  value: string;
  label: string;
  hint?: string;
  total: number;
  male: number;
  female: number;
  capacity?: number;
}

const COLLAPSED = 12;

/**
 * Active santri at a glance, grouped by class, dorm room, program or tier. Clicking a group filters the table below
 * (through CrudPage's preset filters); clicking it again shows everyone.
 */
export function StudentGroups({ students, programTitle, selected, onSelect }: {
  students: StudentRecord[];
  programTitle: (id: string) => string;
  /** The filter currently applied for this grouping, if any ({ key, value }). */
  selected: { key: GroupBy; value: string } | null;
  onSelect: (sel: { key: GroupBy; value: string } | null) => void;
}) {
  const { scope } = useBranch();
  const tiers = useStore(educationTierStore);
  const rooms = useStore(roomStore);
  const [mode, setMode] = useState<GroupBy>("class");
  const [expanded, setExpanded] = useState(false);
  const active = useMemo(() => scope(students, (s) => s.branch).filter((s) => s.status === "Aktif"), [students, scope]);

  const groups = useMemo(() => {
    const m = new Map<string, Group>();
    const keyOf = (s: StudentRecord) =>
      mode === "class" ? s.class : mode === "room" ? s.room : mode === "program" ? s.program ?? "" : tierOfClass(tiers, s.class)?.id ?? "";
    for (const s of active) {
      const value = keyOf(s) || "";
      const g = m.get(value) ?? { value, label: "", total: 0, male: 0, female: 0 };
      g.total++;
      if (s.gender === "L") g.male++;
      else if (s.gender === "P") g.female++;
      m.set(value, g);
    }
    for (const g of m.values()) {
      if (mode === "program") g.label = g.value ? programTitle(g.value) : "Program belum diatur";
      else if (mode === "tier") g.label = tiers.find((t) => t.id === g.value)?.name ?? "Jenjang belum diatur";
      else if (!g.value || g.value === "-") g.label = mode === "room" ? "Belum dapat kamar" : "Belum dapat kelas";
      else g.label = g.value;
      if (mode === "class" && g.value) g.hint = tierOfClass(tiers, g.value)?.name;
      if (mode === "room") {
        const cap = rooms.filter((r) => r.name === g.value).reduce((n, r) => n + (Number(r.capacity) || 0), 0);
        if (cap) g.capacity = cap;
      }
    }
    const order = (g: Group) => (mode === "tier" ? (tiers.find((t) => t.id === g.value)?.order ?? 99) : 0);
    return [...m.values()].sort((a, b) => order(a) - order(b) || (a.value ? 0 : 1) - (b.value ? 0 : 1) || a.label.localeCompare(b.label, "id", { numeric: true }));
  }, [active, mode, tiers, rooms, programTitle]);

  const shown = expanded ? groups : groups.slice(0, COLLAPSED);
  const male = active.filter((s) => s.gender === "L").length;

  return (
    <section aria-label="Santri aktif per kelompok" className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">{active.length} santri aktif</p>
          <p className="text-xs text-muted-foreground">{male} putra · {active.length - male} putri · {groups.length} {MODES.find((x) => x.id === mode)!.label.toLowerCase()}</p>
        </div>
        <div role="tablist" aria-label="Kelompokkan per" className="flex gap-1 rounded-lg bg-muted p-1">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={mode === id}
              onClick={() => { setMode(id); setExpanded(false); }}
              className={cn("flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors sm:px-3", mode === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Belum ada santri aktif.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {shown.map((g) => {
            const isSel = selected?.key === mode && selected.value === g.value;
            const full = g.capacity !== undefined && g.total >= g.capacity;
            return (
              <li key={g.value || "_none"}>
                <button
                  type="button"
                  aria-pressed={isSel}
                  onClick={() => onSelect(isSel ? null : { key: mode, value: g.value })}
                  className={cn(
                    "flex h-full w-full flex-col rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSel ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "hover:border-primary/40 hover:bg-muted/40",
                    !g.value && "border-dashed",
                  )}
                >
                  <span className="truncate text-sm font-semibold" title={g.label}>{g.label}</span>
                  {g.hint && <span className="truncate text-[11px] text-muted-foreground">{g.hint}</span>}
                  <span className="mt-1.5 flex items-baseline gap-1">
                    <span className="text-lg font-bold leading-none">{g.total}</span>
                    {g.capacity !== undefined && <span className={cn("text-xs", full ? "font-semibold text-destructive" : "text-muted-foreground")}>/ {g.capacity}{full ? " penuh" : ""}</span>}
                  </span>
                  <span className="mt-1 text-[11px] text-muted-foreground">{g.male} L · {g.female} P</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {groups.length > COLLAPSED && (
          <button type="button" onClick={() => setExpanded((v) => !v)} className="text-xs font-medium text-primary hover:underline">
            {expanded ? "Tampilkan lebih sedikit" : `Tampilkan semua (${groups.length})`}
          </button>
        )}
        {selected && (
          <button type="button" onClick={() => onSelect(null)} className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
            <X className="h-3.5 w-3.5" aria-hidden="true" /> Hapus pilihan kelompok
          </button>
        )}
      </div>
    </section>
  );
}
