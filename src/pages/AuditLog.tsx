import { useState } from "react";
import { Download, Eye, FileClock, ShieldCheck, Wallet, GraduationCap } from "lucide-react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MiniStat, PageShell, Pill, Section, SimpleTable, type Tone } from "@/components/kit";
import { ALL_BRANCHES, useBranch } from "@/contexts/BranchContext";
import { useStore } from "@/lib/store";
import { useListFilter } from "@/hooks/use-list-controls";
import { FilterBar } from "@/components/data/ListControls";
import { auditStore, type AuditAction, type AuditEntry } from "@/lib/audit";
import { fmtDateTime, today } from "@/lib/dates";

const actionTone: Record<AuditAction, Tone> = {
  create: "success", update: "info", delete: "danger", import: "primary", approve: "success", reject: "warning",
  export: "muted", view_sensitive: "warning", restore: "danger", bulk: "primary",
};
const actionLabel: Record<AuditAction, string> = {
  create: "Tambah", update: "Ubah", delete: "Hapus", import: "Impor", approve: "Setujui", reject: "Tolak",
  export: "Ekspor", view_sensitive: "Buka data sensitif", restore: "Pulihkan", bulk: "Massal",
};
const FINANCE = ["Tagihan", "Pembayaran", "Pengeluaran", "Tabungan", "Uang Saku", "Honorarium"];

function fmtValue(v: unknown) {
  if (v === null || v === undefined || v === "") return <span className="text-muted-foreground">—</span>;
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

const AuditLog = () => {
  const { branch } = useBranch();
  const entries = useStore(auditStore).filter((e) => branch === ALL_BRANCHES || e.branch === branch);
  const [detail, setDetail] = useState<AuditEntry | null>(null);

  const filter = useListFilter(entries, {
    search: (e) => `${e.actor} ${e.summary} ${e.recordId}`,
    searchPlaceholder: "Cari pengguna / ringkasan / record...",
    filters: [
      { key: "area", label: "Area", get: (e) => (e.module === "Nilai" ? "Akademik (nilai)" : FINANCE.includes(e.module) ? "Keuangan" : "Lainnya") },
      { key: "module", label: "Modul", get: (e) => e.module },
      { key: "action", label: "Aksi", get: (e) => actionLabel[e.action] },
      { key: "actor", label: "Pengguna", get: (e) => e.actor },
      { key: "role", label: "Peran", get: (e) => e.role },
      { key: "branch", label: "Cabang", get: (e) => e.branch },
    ],
    dateRange: { label: "Waktu", get: (e) => e.at },
  });
  const rows = filter.filtered;

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(rows.map((e) => ({
      Waktu: e.at, Pengguna: e.actor, Peran: e.role, Cabang: e.branch, Modul: e.module, Aksi: actionLabel[e.action],
      Record: e.recordId, Ringkasan: e.summary, Sebelum: JSON.stringify(e.before ?? null), Sesudah: JSON.stringify(e.after ?? null),
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Audit");
    XLSX.writeFile(wb, `audit-log-${today()}.xlsx`);
  };

  const keys = detail ? [...new Set([...Object.keys(detail.before ?? {}), ...Object.keys(detail.after ?? {})])] : [];

  return (
    <PageShell
      title="Log Audit / Audit Trail"
      subtitle="Jejak perubahan nilai, keuangan, dan data pribadi — tidak dapat diubah atau dihapus dari aplikasi"
      actions={<Button size="sm" variant="outline" onClick={exportXlsx}><Download className="h-4 w-4 mr-1" />Ekspor</Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={FileClock} label="Total entri" value={entries.length} />
        <MiniStat icon={GraduationCap} label="Perubahan nilai" value={entries.filter((e) => e.module === "Nilai").length} tone="info" />
        <MiniStat icon={Wallet} label="Perubahan keuangan" value={entries.filter((e) => FINANCE.includes(e.module)).length} tone="success" />
        <MiniStat icon={Eye} label="Akses data sensitif" value={entries.filter((e) => e.action === "view_sensitive").length} tone="warning" />
      </div>

      <Section
        title="Riwayat perubahan"
        description="Di backend, tabel audit bersifat append-only (tanpa UPDATE/DELETE) dan diisi oleh trigger database"
      >
        <div className="px-4 py-3 border-b bg-muted/10"><FilterBar state={filter} /></div>
        <SimpleTable
          rows={rows}
          unit="entri"
          rowKey={(e) => e.id}
          onRowClick={setDetail}
          columns={[
            { header: "Waktu", cell: (e) => <span className="text-xs whitespace-nowrap">{fmtDateTime(e.at)}</span> },
            { header: "Pengguna", cell: (e) => <div><p className="text-sm">{e.actor}</p><p className="text-[10px] text-muted-foreground">{e.role} · {e.branch}</p></div> },
            { header: "Modul", cell: (e) => <Pill>{e.module}</Pill> },
            { header: "Aksi", cell: (e) => <Pill tone={actionTone[e.action]}>{actionLabel[e.action]}</Pill> },
            { header: "Ringkasan", cell: (e) => <span className="text-xs">{e.summary}</span> },
          ]}
        />
      </Section>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" />Detail audit</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <p><span className="text-muted-foreground">Waktu:</span> {fmtDateTime(detail.at)}</p>
                <p><span className="text-muted-foreground">Pengguna:</span> {detail.actor} ({detail.role})</p>
                <p><span className="text-muted-foreground">Modul:</span> {detail.module}</p>
                <p><span className="text-muted-foreground">Record:</span> <span className="font-mono">{detail.recordId}</span></p>
              </div>
              <p>{detail.summary}</p>
              {keys.length > 0 && (
                <table className="w-full text-xs border rounded-lg overflow-hidden">
                  <thead><tr className="bg-muted/40"><th className="text-left px-3 py-2">Field</th><th className="text-left px-3 py-2">Sebelum</th><th className="text-left px-3 py-2">Sesudah</th></tr></thead>
                  <tbody>
                    {keys.map((k) => (
                      <tr key={k} className="border-t">
                        <td className="px-3 py-1.5 font-mono">{k}</td>
                        <td className="px-3 py-1.5 text-red-700 bg-red-50/50 break-all">{fmtValue(detail.before?.[k])}</td>
                        <td className="px-3 py-1.5 text-green-700 bg-green-50/50 break-all">{fmtValue(detail.after?.[k])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default AuditLog;
