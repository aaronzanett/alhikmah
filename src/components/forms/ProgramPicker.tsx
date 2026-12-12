import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Chooses which programs a setting applies to. Nothing selected means "every program",
 * so new programs are covered automatically.
 */
export function ProgramPicker({ value, onChange, options, allLabel = "Semua program", label }: {
  value: string[] | undefined;
  onChange: (next: string[]) => void;
  options: { value: string; label: string }[];
  allLabel?: string;
  label?: string;
}) {
  const selected = new Set(value ?? []);
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    // Picking every program is the same as "all": store it as empty so new programs are included.
    onChange(next.size === options.length ? [] : options.map((o) => o.value).filter((v) => next.has(v)));
  };
  const chip = (active: boolean) =>
    cn(
      "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active ? "border-primary bg-primary/10 text-primary" : "bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
    );

  return (
    <div role="group" aria-label={label ?? "Program"} className="flex flex-wrap gap-1.5">
      <button type="button" aria-pressed={selected.size === 0} onClick={() => onChange([])} className={chip(selected.size === 0)}>
        {selected.size === 0 && <Check className="h-3 w-3" aria-hidden="true" />}
        {allLabel}
      </button>
      {options.map((o) => {
        const active = selected.has(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={active} onClick={() => toggle(o.value)} className={chip(active)}>
            {active && <Check className="h-3 w-3" aria-hidden="true" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

