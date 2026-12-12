import { useMemo, useState } from "react";
import { notifyGuardians } from "@/lib/notify";
import { AlertOctagon, FileWarning, Gavel, Plus, Printer, ShieldAlert, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DataTable, MiniStat, PageShell, Pill, ProgressBar, Section, type Tone } from "@/components/kit";
import { WarningLetterView } from "@/components/discipline/WarningLetterView";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth, usePermissions } from "@/contexts/AuthContext";
import { newId, useStore } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { fmtDate, today } from "@/lib/dates";
import { pendingWarnings, totalPoints, warningLevel, type WarningLevel } from "@/lib/pesantren";
import {
  thresholdStore, violationStore, violationTypeStore, warningLetterStore,
  type ViolationCategory, type ViolationRecord, type WarningLetter,
} from "@/data/disciplineData";
import { studentStore } from "@/data/studentStore";

const catTone: Record<ViolationCategory, Tone> = { Ringan: "info", Sedang: "warning", Berat: "danger" };
const levelTone: Record<WarningLevel, Tone> = { SP1: "warning", SP2: "danger", SP3: "danger" };

const Discipline = () => {
  const { scope } = useBranch();
  const { user } = useAuth();
  const { can } = usePermissions();
  const audit = useAudit();
  const canManage = can("discipline.manage");
  const records = scope(useStore(violationStore), (r) => r.branch);
  const letters = scope(useStore(warningLetterStore), (l) => l.branch);
  const catalog = useStore(violationTypeStore);
  const thresholds = useStore(thresholdStore);
  const students = scope(useStore(studentStore), (s) => s.branch).filter((s) => s.status === "Aktif");

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ nis: "", violationId: "", description: "" });
  const [viewLetter, setViewLetter] = useState<WarningLetter | null>(null);
  const [draftThresholds, setDraftThresholds] = useState(thresholds);

  const recap = useMemo(() => {
    const byNis = new Map<string, ViolationRecord[]>();
    records.forEach((r) => byNis.set(r.nis, [...(byNis.get(r.nis) ?? []), r]));
    return [...byNis.entries()].map(([nis, recs]) => {
      const pts = totalPoints(recs);
      const issued = letters.filter((l) => l.nis === nis).map((l) => l.level);
      return {
        nis, student: recs[0].student, branch: recs[0].branch, records: recs, points: pts,
        level: warningLevel(pts, thresholds), pending: pendingWarnings(pts, issued, thresholds), issued,
      };
    }).sort((a, b) => b.points - a.points);
  }, [records, letters, thresholds]);

  const pendingCount = recap.reduce((s, r) => s + r.pending.length, 0);

  const addRecord = () => {
    const s = students.find((x) => x.nis === form.nis);
    const v = catalog.find((x) => x.id === form.violationId);
    if (!s || !v) return toast.error("Pilih santri dan jenis pelanggaran");
    const rec: ViolationRecord = {
      id: newId("PLG"), date: today(), nis: s.nis, student: s.name, branch: s.branch, violationId: v.id, violation: v.name,
      category: v.category, points: v.points, description: form.description, reporter: user?.name ?? "-", status: "Aktif",
    };
    violationStore.set((prev) => [rec, ...prev]);
    audit({ module: "Pelanggaran", action: "create", recordId: rec.id, summary: `${s.name}: ${v.name} (+${v.points})`, after: { ...rec }, branch: s.branch });
    const newTotal = totalPoints([...records.filter((r) => r.nis === s.nis), rec]);
    const due = pendingWarnings(newTotal, letters.filter((l) => l.nis === s.nis).map((l) => l.level), thresholds);
    void notifyGuardians([{ trigger: "violation_recorded", nis: s.nis, ref: rec.id, link: "/portal/discipline", vars: { pelanggaran: v.name, poin: v.points, total_poin: newTotal } }]);
    toast.success("Pelanggaran dicatat · notifikasi masuk ke portal wali", {
      description: due.length ? `Total ${newTotal} poin — ${due.join(", ")} perlu diterbitkan.` : `Total ${newTotal} poin.`,
    });
    setAddOpen(false);
    setForm({ nis: "", violationId: "", description: "" });
  };

  const cancelRecord = (r: ViolationRecord) => {
    violationStore.set((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: "Dibatalkan" } : x)));
    audit({ module: "Pelanggaran", action: "update", recordId: r.id, summary: `Pelanggaran ${r.student} dibatalkan`, before: { status: r.status }, after: { status: "Dibatalkan" }, branch: r.branch });
    toast("Catatan dibatalkan — poin tidak dihitung");
  };

  const issueLetter = (row: (typeof recap)[number], level: WarningLevel) => {
    const seq = String(letterCount() + 1).padStart(3, "0");
    const letter: WarningLetter = {
      id: newId("SP"), number: `${seq}/${level}/KSN/${new Date().getFullYear()}`, nis: row.nis, student: row.student, branch: row.branch,
      level, points: row.points, issuedAt: today(), issuedBy: user?.name ?? "-", notifiedGuardian: true,
    };
    warningLetterStore.set((prev) => [letter, ...prev]);
    audit({ module: "Pelanggaran", action: "create", recordId: letter.id, summary: `${level} diterbitkan untuk ${row.student} (${row.points} poin)`, after: { ...letter }, branch: row.branch });
    void notifyGuardians([{ trigger: "warning_letter", nis: row.nis, ref: letter.id, link: "/portal/discipline", vars: { level, total_poin: row.points } }]);
    toast.success(`${level} diterbitkan`, { description: "Surat tampil di portal wali; notifikasi WhatsApp & email masuk antrean." });
    setViewLetter(letter);
  };

  const saveThresholds = () => {
    const { SP1, SP2, SP3 } = draftThresholds;
    if (!(SP1 > 0 && SP1 < SP2 && SP2 < SP3)) return toast.error("Ambang harus naik: SP1 < SP2 < SP3");
    thresholdStore.set(draftThresholds);
    toast.success("Ambang batas disimpan");
  };

  const sp = (l: WarningLevel) => thresholds[l];

  return (
    <PageShell
      title="Kedisiplinan / Discipline"
      subtitle="Poin pelanggaran santri dengan ambang batas surat peringatan otomatis"
      actions={canManage && <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" /> Catat Pelanggaran</Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={Gavel} label="Pelanggaran tercatat" value={records.filter((r) => r.status === "Aktif").length} />
        <MiniStat icon={Users} label="Santri dengan poin" value={recap.length} tone="info" />
        <MiniStat icon={FileWarning} label="SP perlu diterbitkan" value={pendingCount} tone={pendingCount ? "danger" : "success"} />
        <MiniStat icon={ShieldAlert} label="Ambang SP1 / SP2 / SP3" value={`${sp("SP1")}/${sp("SP2")}/${sp("SP3")}`} tone="warning" />
      </div>

      {pendingCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900 p-4">
          <AlertOctagon className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-red-800 dark:text-red-300">Ambang batas terlampaui</p>
            <p className="text-red-700 dark:text-red-400 text-xs">
              {recap.filter((r) => r.pending.length).map((r) => `${r.student} (${r.points} poin → ${r.pending.join(", ")})`).join(" · ")}
            </p>
          </div>
        </div>
      )}

      <Tabs defaultValue="recap">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="recap">Rekap Poin</TabsTrigger>
          <TabsTrigger value="records">Catatan Pelanggaran</TabsTrigger>
          <TabsTrigger value="letters">Surat Peringatan</TabsTrigger>
          <TabsTrigger value="settings">Aturan & Ambang</TabsTrigger>
        </TabsList>

        <TabsContent value="recap" className="mt-4">
          <Section title="Akumulasi poin per santri">
            <DataTable
              rows={recap}
              rowKey={(r) => r.nis}
              unit="santri"
              filter={{
                search: (r) => `${r.student} ${r.nis}`,
                searchPlaceholder: "Cari santri / NIS...",
                filters: [
                  { key: "level", label: "Status", get: (r) => r.level ?? "Aman" },
                  { key: "pending", label: "SP tertunda", get: (r) => (r.pending.length ? "Perlu diterbitkan" : "Tidak ada") },
                  { key: "branch", label: "Cabang", get: (r) => r.branch },
                ],
              }}
              columns={[
                { header: "Santri", cell: (r) => <div><p className="font-medium">{r.student}</p><p className="text-[10px] text-muted-foreground">{r.nis} · {r.branch}</p></div> },
                { header: "Poin", cell: (r) => (
                  <div className="min-w-[140px] space-y-1">
                    <div className="flex justify-between text-xs"><span className="font-semibold">{r.points}</span><span className="text-muted-foreground">/ {sp("SP3")}</span></div>
                    <ProgressBar value={(r.points / sp("SP3")) * 100} tone={r.level ? "danger" : r.points >= sp("SP1") * 0.6 ? "warning" : "primary"} />
                  </div>
                ) },
                { header: "Status", cell: (r) => r.level ? <Pill tone={levelTone[r.level]}>{r.level}</Pill> : <Pill tone="success">Aman</Pill> },
                { header: "Sudah terbit", cell: (r) => r.issued.length ? r.issued.join(", ") : <span className="text-muted-foreground">-</span> },
                { header: "Aksi", cell: (r) => canManage && r.pending.length ? (
                  <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => issueLetter(r, r.pending[0])}>Terbitkan {r.pending[0]}</Button>
                ) : <span className="text-[10px] text-muted-foreground">—</span> },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="records" className="mt-4">
          <Section title="Catatan pelanggaran">
            <DataTable
              rows={records}
              rowKey={(r) => r.id}
              unit="catatan"
              filter={{
                search: (r) => `${r.student} ${r.violation} ${r.description}`,
                searchPlaceholder: "Cari santri / pelanggaran...",
                filters: [
                  { key: "category", label: "Kategori", get: (r) => r.category },
                  { key: "violation", label: "Pelanggaran", get: (r) => r.violation },
                  { key: "status", label: "Status", get: (r) => r.status },
                  { key: "reporter", label: "Pelapor", get: (r) => r.reporter },
                  { key: "branch", label: "Cabang", get: (r) => r.branch },
                ],
                dateRange: { get: (r) => r.date },
              }}
              rowClassName={(r) => (r.status === "Dibatalkan" ? "opacity-50 line-through" : undefined)}
              columns={[
                { header: "Tanggal", cell: (r) => <span className="text-xs whitespace-nowrap">{fmtDate(r.date, "d MMM yyyy")}</span> },
                { header: "Santri", cell: (r) => <span className="font-medium">{r.student}</span> },
                { header: "Pelanggaran", cell: (r) => <div><p className="text-xs">{r.violation}</p><p className="text-[10px] text-muted-foreground">{r.description}</p></div> },
                { header: "Kategori", cell: (r) => <Pill tone={catTone[r.category]}>{r.category}</Pill> },
                { header: "Poin", cell: (r) => <span className="font-semibold">+{r.points}</span>, className: "text-right" },
                { header: "Pelapor", cell: (r) => <span className="text-xs text-muted-foreground">{r.reporter}</span> },
                { header: "", cell: (r) => canManage && r.status === "Aktif" ? (
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => cancelRecord(r)}>Batalkan</Button>
                ) : null },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="letters" className="mt-4">
          <Section title="Surat peringatan yang diterbitkan">
            <DataTable
              rows={letters}
              rowKey={(l) => l.id}
              unit="surat"
              filter={{
                search: (l) => `${l.student} ${l.number}`,
                searchPlaceholder: "Cari santri / nomor surat...",
                filters: [
                  { key: "level", label: "Level", get: (l) => l.level },
                  { key: "issuedBy", label: "Penerbit", get: (l) => l.issuedBy },
                  { key: "branch", label: "Cabang", get: (l) => l.branch },
                ],
                dateRange: { get: (l) => l.issuedAt },
              }}
              columns={[
                { header: "Nomor", cell: (l) => <span className="font-mono text-xs">{l.number}</span> },
                { header: "Santri", cell: (l) => l.student },
                { header: "Level", cell: (l) => <Pill tone={levelTone[l.level]}>{l.level}</Pill> },
                { header: "Poin", cell: (l) => l.points },
                { header: "Tanggal", cell: (l) => fmtDate(l.issuedAt) },
                { header: "Wali", cell: (l) => l.notifiedGuardian ? <Pill tone="success">Diberitahu</Pill> : <Pill>Belum</Pill> },
                { header: "", cell: (l) => <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setViewLetter(l)}>Lihat</Button> },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="settings" className="mt-4 grid lg:grid-cols-2 gap-4">
          <Section title="Ambang batas surat peringatan" description="SP diterbitkan bertahap saat akumulasi poin mencapai ambang">
            <div className="p-5 space-y-4">
              {(["SP1", "SP2", "SP3"] as WarningLevel[]).map((l) => (
                <div key={l} className="flex items-center gap-3">
                  <Pill tone={levelTone[l]} className="w-12 justify-center">{l}</Pill>
                  <Input type="number" className="w-28" disabled={!canManage} value={draftThresholds[l]}
                    onChange={(e) => setDraftThresholds((t) => ({ ...t, [l]: Number(e.target.value) }))} />
                  <span className="text-xs text-muted-foreground">poin</span>
                </div>
              ))}
              {canManage && <Button size="sm" onClick={saveThresholds}>Simpan ambang</Button>}
            </div>
          </Section>
          <Section title="Katalog pelanggaran">
            <DataTable
              rows={catalog}
              rowKey={(v) => v.id}
              unit="jenis"
              filter={{
                search: (v) => v.name,
                searchPlaceholder: "Cari pelanggaran...",
                filters: [
                  { key: "category", label: "Kategori", get: (v) => v.category },
                  { key: "points", label: "Poin", get: (v) => String(v.points) },
                ],
              }}
              columns={[
                { header: "Pelanggaran", cell: (v) => v.name },
                { header: "Kategori", cell: (v) => <Pill tone={catTone[v.category]}>{v.category}</Pill> },
                { header: "Poin", cell: (v) => v.points, className: "text-right" },
              ]}
            />
          </Section>
        </TabsContent>
      </Tabs>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Catat Pelanggaran</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Santri</Label>
              <Select value={form.nis} onValueChange={(v) => setForm((f) => ({ ...f, nis: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih santri" /></SelectTrigger>
                <SelectContent>{students.map((s) => <SelectItem key={s.nis} value={s.nis}>{s.name} · {s.class}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Jenis pelanggaran</Label>
              <Select value={form.violationId} onValueChange={(v) => setForm((f) => ({ ...f, violationId: v }))}>
                <SelectTrigger><SelectValue placeholder="Pilih pelanggaran" /></SelectTrigger>
                <SelectContent>{catalog.map((v) => <SelectItem key={v.id} value={v.id}>{v.name} · {v.category} ({v.points} poin)</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Kronologi</Label>
              <Textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Tuliskan kejadian secara faktual" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Batal</Button>
            <Button onClick={addRecord}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewLetter} onOpenChange={(o) => !o && setViewLetter(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Surat Peringatan</DialogTitle></DialogHeader>
          {viewLetter && <WarningLetterView letter={viewLetter} records={records.filter((r) => r.nis === viewLetter.nis && r.status === "Aktif")} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1" /> Cetak</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

/** Running count of letters across all branches, for sequential numbering. */
function letterCount() {
  return warningLetterStore.get().length;
}

export default Discipline;
