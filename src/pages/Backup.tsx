import { useRef, useState } from "react";
import { CheckCircle2, DatabaseBackup, Download, HardDrive, Loader2, Save, Server, ShieldCheck, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DataTable, MiniStat, PageShell, Pill, Section } from "@/components/kit";
import { reloadAllStores, useStore } from "@/lib/store";
import { api, ApiError } from "@/lib/api";
import { auditStore } from "@/lib/audit";
import { fmtDateTime } from "@/lib/dates";
import { backupConfigStore, backupRunStore, type BackupConfig } from "@/data/complianceData";

/** What the server says a restore would change (POST /api/backup/restore with dryRun). */
interface RestoreSummary {
  createdAt: string;
  createdBy?: string;
  modules: { collection: string; current: number; backup: number; kept: boolean }[];
  totalCurrent: number;
  totalBackup: number;
  branches: number;
  paymentIntents: number;
  files?: number;
}

/** Backups the server keeps in BACKUP_DIR can be downloaded again from the history. */
const STORED_NAME = /^backup-al-hikmah-[0-9-]+\.json\.gz(\.enc)?$/;

async function downloadFrom(url: string, fallbackName: string) {
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.error ?? `Unduhan gagal (${res.status}).`);
  }
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? fallbackName;
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
  URL.revokeObjectURL(href);
  return { name, size: blob.size };
}

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "Terjadi kesalahan. Coba lagi.");

const Backup = () => {
  const config = useStore(backupConfigStore);
  const runs = useStore(backupRunStore);
  const [draft, setDraft] = useState<BackupConfig>({ enabled: config.enabled, time: config.time, retentionDays: config.retentionDays, encrypt: config.encrypt });
  const [pending, setPending] = useState<{ backup: unknown; summary: RestoreSummary } | null>(null);
  const [busy, setBusy] = useState<"export" | "store" | "check" | "restore" | string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const lastOk = runs.find((r) => r.status === "Berhasil");
  const successRate = runs.length ? Math.round((runs.filter((r) => r.status === "Berhasil").length / runs.length) * 100) : 0;

  const saveConfig = () => {
    if (draft.retentionDays < 7) return toast.error("Retensi minimal 7 hari");
    backupConfigStore.set(draft);
    toast.success("Jadwal backup disimpan", {
      description: draft.enabled ? `Server menyimpan backup setiap hari pukul ${draft.time} WIB, disimpan ${draft.retentionDays} hari.` : "Backup otomatis dimatikan.",
    });
  };

  /** Same as the nightly backup, now: the server writes it to its backup folder. */
  const storeNow = async () => {
    setBusy("store");
    try {
      const r = await api<{ ok: boolean; name?: string; note: string }>("/backup/run", { body: {} });
      toast.success("Backup disimpan di server", { description: `${r.name} · ${r.note}` });
    } catch (e) {
      toast.error("Backup gagal disimpan", { description: errorText(e) });
    } finally {
      backupRunStore.reset();
      auditStore.reset();
      setBusy(null);
    }
  };

  const downloadStored = async (name: string) => {
    setBusy(name);
    try {
      const r = await downloadFrom(`/api/backup/stored/${encodeURIComponent(name)}`, name.replace(/\.gz(\.enc)?$/, ""));
      toast.success("Backup diunduh", { description: `${r.name} — dapat dipulihkan dengan tombol Pulihkan.` });
    } catch (e) {
      toast.error("Backup tidak dapat diunduh", { description: errorText(e) });
    } finally {
      setBusy(null);
    }
  };

  /** The server reads every module straight from the database, so nothing depends on which pages were opened. */
  const backupNow = async () => {
    setBusy("export");
    try {
      const { name, size } = await downloadFrom("/api/backup/export", "backup-al-hikmah.json");
      backupRunStore.reset();
      auditStore.reset();
      toast.success("Backup diunduh", { description: `${name} · ${(size / 1024 / 1024).toFixed(1)} MB. Simpan di lokasi terenkripsi — file berisi data pribadi.` });
    } catch (e) {
      toast.error("Backup gagal", { description: errorText(e) });
    } finally {
      setBusy(null);
    }
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("check");
    file
      .text()
      .then((text) => {
        let backup: unknown;
        try {
          backup = JSON.parse(text);
        } catch {
          throw new ApiError(400, "File bukan backup Al-Hikmah yang valid.");
        }
        // The server checks the checksum and manifest and reports what would change, without writing anything.
        return api<{ summary: RestoreSummary }>("/backup/restore", { body: { backup, dryRun: true } }).then((r) => setPending({ backup, summary: r.summary }));
      })
      .catch((err) => toast.error("Backup tidak dapat dipulihkan", { description: errorText(err) }))
      .finally(() => setBusy(null));
  };

  const restore = async () => {
    if (!pending) return;
    setBusy("restore");
    try {
      const r = await api<{ summary: RestoreSummary }>("/backup/restore", { body: { backup: pending.backup } });
      reloadAllStores();
      toast.success("Data dipulihkan", { description: `${r.summary.totalBackup} data dari backup ${fmtDateTime(r.summary.createdAt)} telah dipulihkan dan diverifikasi.` });
      setPending(null);
    } catch (e) {
      toast.error("Pemulihan gagal — tidak ada data yang diubah", { description: errorText(e) });
    } finally {
      setBusy(null);
    }
  };

  const changed = pending?.summary.modules.filter((m) => !m.kept && m.current !== m.backup) ?? [];

  return (
    <PageShell
      title="Backup & Pemulihan"
      subtitle="Backup otomatis harian terenkripsi + backup/pemulihan manual"
      actions={
        <>
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => fileRef.current?.click()}>
            {busy === "check" ? <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4 mr-1" aria-hidden="true" />}Pulihkan
          </Button>
          <Button size="sm" variant="outline" disabled={!!busy} onClick={storeNow}>
            {busy === "store" ? <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" /> : <Server className="h-4 w-4 mr-1" aria-hidden="true" />}Simpan di server
          </Button>
          <Button size="sm" disabled={!!busy} onClick={backupNow}>
            {busy === "export" ? <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4 mr-1" aria-hidden="true" />}Backup sekarang
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        </>
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={DatabaseBackup} label="Backup terakhir berhasil" value={lastOk ? fmtDateTime(lastOk.at) : "-"} />
        <MiniStat icon={CheckCircle2} label="Tingkat keberhasilan" value={`${successRate}%`} tone={successRate >= 90 ? "success" : "warning"} />
        <MiniStat icon={HardDrive} label="Retensi" value={`${config.retentionDays} hari`} tone="info" />
        <MiniStat icon={ShieldCheck} label="Enkripsi backup server" value={config.encrypt ? "AES-256-GCM" : "Mati"} tone={config.encrypt ? "success" : "danger"} />
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <Section title="Jadwal backup otomatis" description="Server API membuat backup lengkap setiap hari pada jam ini dan menyimpannya di folder backup server (BACKUP_DIR). Backup yang lebih tua dari masa retensi dihapus otomatis." className="lg:col-span-2">
          <div className="p-5 space-y-3">
            <label className="flex items-center justify-between text-sm"><span>Backup harian aktif</span><Switch checked={draft.enabled} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} /></label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Jam (WIB)</Label><Input type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Retensi (hari)</Label><Input type="number" min={7} value={draft.retentionDays} onChange={(e) => setDraft({ ...draft, retentionDays: Number(e.target.value) })} /></div>
            </div>
            <label className="flex items-center justify-between text-sm"><span>Enkripsi file backup (AES-256-GCM)</span><Switch checked={draft.encrypt} onCheckedChange={(v) => setDraft({ ...draft, encrypt: v })} /></label>
            <p className="text-[11px] text-muted-foreground">
              Kunci enkripsi diatur di server (BACKUP_ENCRYPTION_KEY). Salin folder backup ke lokasi lain (mis. dengan rclone) untuk salinan di luar server — lihat docs/BACKUP.md.
              Backup yang gagal tercatat di riwayat di samping.
            </p>
            <Button size="sm" onClick={saveConfig}><Save className="h-4 w-4 mr-1" aria-hidden="true" />Simpan jadwal</Button>
            {!draft.encrypt && <p className="text-[11px] text-red-600">Backup berisi data pribadi santri — UU PDP mewajibkan pengamanan yang layak. Enkripsi sangat disarankan.</p>}
          </div>
        </Section>

        <Section title="Riwayat backup" className="lg:col-span-3">
          <DataTable
            rows={runs}
            unit="backup"
            filter={{
              search: (r) => `${r.location} ${r.note ?? ""}`,
              searchPlaceholder: "Cari lokasi / catatan...",
              filters: [
                { key: "kind", label: "Jenis", get: (r) => r.kind },
                { key: "status", label: "Status", get: (r) => r.status },
              ],
              dateRange: { label: "Waktu", get: (r) => r.at },
            }}
            rowKey={(r) => r.id}
            columns={[
              { header: "Waktu", cell: (r) => <span className="text-xs whitespace-nowrap">{fmtDateTime(r.at)}</span> },
              { header: "Jenis", cell: (r) => <Pill tone={r.kind === "Manual" ? "info" : "muted"}>{r.kind}</Pill> },
              { header: "Ukuran", cell: (r) => <span className="text-xs">{(r.sizeKb / 1024).toFixed(1)} MB</span>, className: "text-right" },
              { header: "Status", cell: (r) => r.status === "Berhasil" ? <Pill tone="success"><CheckCircle2 className="h-3 w-3" />Berhasil</Pill> : <Pill tone="danger"><XCircle className="h-3 w-3" />Gagal</Pill> },
              { header: "Lokasi / catatan", cell: (r) => <div className="text-[11px]"><p className="font-mono truncate max-w-[220px]">{r.location}</p>{r.note && <p className="text-muted-foreground">{r.note}</p>}</div> },
              {
                header: "",
                cell: (r) =>
                  r.status === "Berhasil" && STORED_NAME.test(r.location) ? (
                    <Button size="icon" variant="ghost" className="h-8 w-8" disabled={!!busy} aria-label={`Unduh ${r.location}`} title="Unduh backup dari server" onClick={() => downloadStored(r.location)}>
                      {busy === r.location ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Section>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Setiap backup dibuat langsung dari database server: seluruh data modul, cabang, transaksi pembayaran, dan file unggahan (gambar &amp; template), lengkap dengan manifest dan checksum.
        Akun pengguna dan kata sandi tidak ikut disimpan. Log audit dan riwayat backup tidak pernah ditimpa saat pemulihan.
      </p>

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && busy !== "restore" && setPending(null)}>
        <AlertDialogContent className="max-h-[90vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Pulihkan data dari backup?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                {pending && (
                  <p>
                    Backup {fmtDateTime(pending.summary.createdAt)}{pending.summary.createdBy ? ` oleh ${pending.summary.createdBy}` : ""} lolos pemeriksaan checksum dan manifest.
                    Berisi <b>{pending.summary.totalBackup}</b> data (saat ini {pending.summary.totalCurrent}), {pending.summary.branches} cabang, {pending.summary.paymentIntents} transaksi pembayaran{pending.summary.files ? `, dan ${pending.summary.files} file unggahan` : ""}.
                  </p>
                )}
                <p>Seluruh data modul dan pembayaran saat ini akan <b>ditimpa</b>. Log audit dan riwayat backup tetap disimpan. Pemulihan berjalan dalam satu transaksi: jika verifikasi gagal, tidak ada data yang berubah.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pending && changed.length === 0 && (
            <p className="rounded-md border px-3 py-2 text-xs text-muted-foreground">Jumlah data setiap modul sama dengan isi backup.</p>
          )}
          {changed.length > 0 && (
            <div className="rounded-md border text-xs">
              <p className="border-b px-3 py-2 font-medium text-foreground">{changed.length} modul berubah</p>
              <ul className="max-h-48 divide-y overflow-y-auto">
                {changed.map((m) => (
                  <li key={m.collection} className="flex justify-between gap-3 px-3 py-1.5">
                    <span className="font-mono">{m.collection}</span>
                    <span className={m.backup < m.current ? "text-destructive" : "text-muted-foreground"}>{m.current} → {m.backup}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy === "restore"}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy === "restore"}
              onClick={(e) => {
                e.preventDefault();
                void restore();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busy === "restore" && <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" />}Timpa & pulihkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageShell>
  );
};

export default Backup;
