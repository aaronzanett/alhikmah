import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowRight, ArrowUp, Layers, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { newId, useStore } from "@/lib/store";
import type { EducationTier } from "@/lib/educationTiers";
import { educationTierStore } from "@/data/admissionData";

type Draft = Omit<EducationTier, "levels"> & { levelsText: string };

const toDraft = (t: EducationTier): Draft => ({ ...t, levelsText: t.levels.join(", ") });
const levelsOf = (d: Draft) => d.levelsText.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);

/** Problems that would make promotion ambiguous, in plain words. Empty = OK to save. */
function problems(drafts: Draft[]): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  for (const d of drafts) {
    if (!d.name.trim()) out.push("Setiap jenjang perlu nama.");
    const lv = levelsOf(d);
    if (!lv.length) out.push(`${d.name || "Jenjang"} belum punya tingkat.`);
    for (const l of lv) {
      if (/[\s-]/.test(l)) out.push(`Tingkat "${l}" tidak boleh berisi spasi atau tanda "-" (nama kelas memakai "${l.split(/[\s-]/)[0]}-A").`);
      if (seen.has(l)) out.push(`Tingkat ${l} ada di dua jenjang (${seen.get(l)} dan ${d.name}).`);
      seen.set(l, d.name);
    }
  }
  // A tier must not lead back to itself (MTs → MA → MTs …).
  for (const d of drafts) {
    const visited = new Set<string>();
    let cur: Draft | undefined = d;
    while (cur && cur.after !== "alumni") {
      if (visited.has(cur.id)) { out.push(`Urutan lanjutan ${d.name} berputar kembali. Pilih "Lulus" untuk jenjang terakhir.`); break; }
      visited.add(cur.id);
      cur = drafts.find((x) => x.id === cur!.after);
    }
  }
  return [...new Set(out)];
}

/**
 * Jenjang & tingkat: the level lists classes pick from, and how year-end promotion moves santri (VII → VIII → IX,
 * then graduate or continue into the next tier).
 */
export function TierEditor({ triggerLabel = "Atur jenjang & tingkat" }: { triggerLabel?: string }) {
  const tiers = useStore(educationTierStore);
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  useEffect(() => {
    if (open) setDrafts([...tiers].sort((a, b) => a.order - b.order).map(toDraft));
  }, [open, tiers]);

  const update = (id: string, patch: Partial<Draft>) => setDrafts((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const move = (i: number, dir: -1 | 1) =>
    setDrafts((ds) => {
      const next = [...ds];
      const j = i + dir;
      if (j < 0 || j >= next.length) return ds;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (id: string) => setDrafts((ds) => ds.filter((d) => d.id !== id).map((d) => (d.after === id ? { ...d, after: "alumni" } : d)));
  const add = () => setDrafts((ds) => [...ds, { id: newId("tier"), name: "", levelsText: "", after: "alumni", order: ds.length + 1 }]);
  const issues = problems(drafts);

  const save = () => {
    if (issues.length) return toast.error(issues[0]);
    educationTierStore.set(drafts.map((d, i) => ({ id: d.id, name: d.name.trim(), levels: levelsOf(d), after: d.after, order: i + 1 })));
    toast.success("Jenjang disimpan");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5"><Layers className="h-4 w-4" aria-hidden="true" /> {triggerLabel}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Jenjang pendidikan &amp; tingkat kelas</DialogTitle>
          <DialogDescription>
            Tingkat muncul di formulir kelas (kelas "VII-A" bertingkat VII). Saat tutup tahun ajaran, santri naik satu tingkat; di tingkat terakhir mereka lulus atau lanjut ke jenjang berikutnya.
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3">
          {drafts.map((d, i) => {
            const lv = levelsOf(d);
            const nextTier = drafts.find((x) => x.id === d.after);
            const after = d.after === "alumni" || !nextTier ? "Lulus (alumni)" : `${levelsOf(nextTier)[0] ?? "?"} · ${nextTier.name}`;
            return (
              <li key={d.id} className="rounded-xl border p-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
                  <div className="space-y-1.5">
                    <Label htmlFor={`tier-name-${d.id}`}>Nama jenjang</Label>
                    <Input id={`tier-name-${d.id}`} value={d.name} onChange={(e) => update(d.id, { name: e.target.value })} placeholder="mis. MTs / SMP" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`tier-levels-${d.id}`}>Tingkat, berurutan</Label>
                    <Input id={`tier-levels-${d.id}`} value={d.levelsText} onChange={(e) => update(d.id, { levelsText: e.target.value })} placeholder="VII, VIII, IX" />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor={`tier-after-${d.id}`}>Setelah tingkat terakhir</Label>
                    <Select value={d.after} onValueChange={(v) => update(d.id, { after: v })}>
                      <SelectTrigger id={`tier-after-${d.id}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="alumni">Lulus, pindah ke data alumni</SelectItem>
                        {drafts.filter((x) => x.id !== d.id).map((x) => <SelectItem key={x.id} value={x.id}>Lanjut ke {x.name || "jenjang tanpa nama"}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground" aria-label="Alur kenaikan">
                    {lv.map((l) => <span key={l} className="flex items-center gap-1"><span className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">{l}</span><ArrowRight className="h-3 w-3" aria-hidden="true" /></span>)}
                    <span className="font-medium text-foreground">{after}</span>
                  </p>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Naikkan ${d.name}`}><ArrowUp className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => move(i, 1)} disabled={i === drafts.length - 1} aria-label={`Turunkan ${d.name}`}><ArrowDown className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:text-destructive" onClick={() => remove(d.id)} aria-label={`Hapus ${d.name}`}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <Button type="button" variant="outline" className="w-full gap-1.5 border-dashed" onClick={add}><Plus className="h-4 w-4" aria-hidden="true" /> Tambah jenjang</Button>
        {issues.length > 0 && (
          <ul role="alert" className="space-y-1 rounded-lg bg-destructive/5 p-3 text-xs text-destructive">
            {issues.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button onClick={save} disabled={issues.length > 0}>Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
