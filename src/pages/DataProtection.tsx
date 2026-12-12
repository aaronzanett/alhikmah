import { useEffect, useState } from "react";
import { AlertTriangle, ClipboardList, FileCheck2, Scale, ShieldAlert, Timer, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DataTable, MiniStat, PageShell, Pill, Section, type Tone } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { BREACH_NOTICE_HOURS, DATA_SUBJECT_RIGHTS, DSR_SLA_HOURS, hoursRemaining } from "@/lib/pdp";
import { consentStore, dsrStore, incidentStore, retentionStore, ropaStore, type DataSubjectRequest } from "@/data/complianceData";

const dsrTone: Record<DataSubjectRequest["status"], Tone> = { Baru: "warning", Diverifikasi: "info", Diproses: "primary", Selesai: "success", Ditolak: "danger" };
const rightLabel = (k: string) => DATA_SUBJECT_RIGHTS.find((r) => r.key === k)?.label ?? k;
const rightArticle = (k: string) => DATA_SUBJECT_RIGHTS.find((r) => r.key === k)?.article ?? "";

function SlaBadge({ from, closed }: { from: string; closed?: boolean }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  if (closed) return <Pill tone="success">Selesai</Pill>;
  const h = hoursRemaining(from, DSR_SLA_HOURS, now);
  return <Pill tone={h < 0 ? "danger" : h < 24 ? "warning" : "info"}><Timer className="h-3 w-3" />{h < 0 ? `Lewat ${-h} jam` : `${h} jam lagi`}</Pill>;
}

const DataProtection = () => {
  const { scope } = useBranch();
  const { user } = useAuth();
  const audit = useAudit();
  const requests = scope(useStore(dsrStore), (r) => r.branch);
  const consents = scope(useStore(consentStore), (c) => c.branch);
  const retention = useStore(retentionStore);
  const incidents = useStore(incidentStore);
  const ropa = useStore(ropaStore);
  const [handle, setHandle] = useState<DataSubjectRequest | null>(null);
  const [resolution, setResolution] = useState("");

  const open = requests.filter((r) => !["Selesai", "Ditolak"].includes(r.status));
  const overdue = open.filter((r) => hoursRemaining(r.receivedAt, DSR_SLA_HOURS, new Date()) < 0);

  const advance = (r: DataSubjectRequest, status: DataSubjectRequest["status"]) => {
    if (["Selesai", "Ditolak"].includes(status) && !resolution.trim()) return toast.error("Isi tindakan / alasan");
    dsrStore.set((prev) => prev.map((x) => (x.id === r.id ? {
      ...x, status, handler: user?.name, resolution: resolution || x.resolution,
      closedAt: ["Selesai", "Ditolak"].includes(status) ? new Date().toISOString() : x.closedAt,
    } : x)));
    audit({ module: "Data Pribadi", action: "update", recordId: r.id, summary: `Permintaan ${rightLabel(r.right)} dari ${r.requester} → ${status}`, before: { status: r.status }, after: { status }, branch: r.branch });
    toast.success(`Status permintaan: ${status}`);
    setHandle(null);
    setResolution("");
  };

  return (
    <PageShell
      title="Pelindungan Data Pribadi (UU PDP)"
      subtitle="UU No. 27 Tahun 2022 — hak subjek data, persetujuan, retensi, insiden, dan catatan pemrosesan"
      actions={<Button asChild size="sm" variant="outline"><Link to="/privacy" target="_blank">Kebijakan Privasi publik ↗</Link></Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={ClipboardList} label="Permintaan terbuka" value={open.length} tone="warning" />
        <MiniStat icon={Timer} label={`Lewat batas ${DSR_SLA_HOURS / 24}×24 jam`} value={overdue.length} tone={overdue.length ? "danger" : "success"} />
        <MiniStat icon={UserCheck} label="Rekam persetujuan" value={consents.length} tone="info" />
        <MiniStat icon={ShieldAlert} label="Insiden 12 bulan" value={incidents.length} tone={incidents.some((i) => i.status !== "Ditutup") ? "danger" : "muted"} />
      </div>

      <Tabs defaultValue="dsr">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="dsr">Permintaan Subjek Data</TabsTrigger>
          <TabsTrigger value="consent">Persetujuan</TabsTrigger>
          <TabsTrigger value="retention">Retensi</TabsTrigger>
          <TabsTrigger value="ropa">Catatan Pemrosesan</TabsTrigger>
          <TabsTrigger value="incident">Insiden</TabsTrigger>
        </TabsList>

        <TabsContent value="dsr" className="mt-4">
          <Section title="Permintaan hak subjek data" description={`Wajib ditanggapi paling lambat ${DSR_SLA_HOURS / 24}×24 jam sejak diterima`}>
            <DataTable
              rows={[...requests].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))}
              unit="permintaan"
              filter={{
                search: (r) => `${r.requester} ${r.subject} ${r.detail}`,
                searchPlaceholder: "Cari pemohon / subjek / detail...",
                filters: [
                  { key: "right", label: "Hak", get: (r) => rightLabel(r.right) },
                  { key: "status", label: "Status", get: (r) => r.status },
                  { key: "relation", label: "Pemohon", get: (r) => r.relation },
                  { key: "sla", label: "Batas waktu", get: (r) => (["Selesai", "Ditolak"].includes(r.status) ? "Ditutup" : hoursRemaining(r.receivedAt, DSR_SLA_HOURS, new Date()) < 0 ? "Lewat batas" : "Dalam batas") },
                  { key: "branch", label: "Cabang", get: (r) => r.branch },
                ],
                dateRange: { label: "Diterima", get: (r) => r.receivedAt },
              }}
              rowKey={(r) => r.id}
              columns={[
                { header: "Diterima", cell: (r) => <span className="text-xs whitespace-nowrap">{fmtDateTime(r.receivedAt)}</span> },
                { header: "Pemohon", cell: (r) => <div><p className="font-medium">{r.requester}</p><p className="text-[10px] text-muted-foreground">{r.relation} · data {r.subject}</p></div> },
                { header: "Hak", cell: (r) => <div><p className="text-xs">{rightLabel(r.right)}</p><p className="text-[10px] text-muted-foreground">{rightArticle(r.right)}</p></div> },
                { header: "Detail", cell: (r) => <span className="text-xs max-w-[220px] block">{r.detail}</span> },
                { header: "Status", cell: (r) => <Pill tone={dsrTone[r.status]}>{r.status}</Pill> },
                { header: "Batas waktu", cell: (r) => <SlaBadge from={r.receivedAt} closed={["Selesai", "Ditolak"].includes(r.status)} /> },
                { header: "", cell: (r) => !["Selesai", "Ditolak"].includes(r.status) ? <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setHandle(r)}>Tangani</Button> : null },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="consent" className="mt-4">
          <Section title="Rekam jejak persetujuan" description="Data anak diproses atas persetujuan orang tua/wali (Pasal 25). Penarikan persetujuan berlaku sejak dicatat.">
            <DataTable
              rows={consents}
              unit="persetujuan"
              filter={{
                search: (c) => `${c.subject} ${c.nis} ${c.givenBy}`,
                searchPlaceholder: "Cari subjek / NIS / pemberi...",
                filters: [
                  { key: "purpose", label: "Tujuan", get: (c) => c.purpose },
                  { key: "granted", label: "Status", get: (c) => (c.granted ? "Disetujui" : "Tidak / dicabut") },
                  { key: "channel", label: "Melalui", get: (c) => c.channel },
                  { key: "branch", label: "Cabang", get: (c) => c.branch },
                ],
                dateRange: { get: (c) => c.at },
              }}
              rowKey={(c) => c.id}
              columns={[
                { header: "Subjek", cell: (c) => <div><p className="font-medium">{c.subject}</p><p className="text-[10px] text-muted-foreground">{c.nis}</p></div> },
                { header: "Tujuan", cell: (c) => <span className="text-xs">{c.purpose}</span> },
                { header: "Status", cell: (c) => <Pill tone={c.granted ? "success" : "muted"}>{c.granted ? "Disetujui" : "Tidak / dicabut"}</Pill> },
                { header: "Oleh", cell: (c) => <span className="text-xs">{c.givenBy}</span> },
                { header: "Melalui", cell: (c) => <span className="text-xs text-muted-foreground">{c.channel} · {fmtDate(c.at)}</span> },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="retention" className="mt-4">
          <Section title="Kebijakan retensi" description="Data dimusnahkan/dianonimkan setelah masa retensi berakhir (Pasal 43–44)">
            <DataTable
              rows={retention}
              unit="kebijakan"
              filter={{
                search: (r) => `${r.category} ${r.examples}`,
                searchPlaceholder: "Cari kategori data...",
                filters: [{ key: "action", label: "Tindakan", get: (r) => r.action }],
              }}
              rowKey={(r) => r.id}
              columns={[
                { header: "Kategori", cell: (r) => <div><p className="font-medium">{r.category}</p><p className="text-[10px] text-muted-foreground">{r.examples}</p></div> },
                { header: "Masa simpan", cell: (r) => <span className="text-xs">{r.retention}</span> },
                { header: "Dasar", cell: (r) => <span className="text-xs">{r.basis}</span> },
                { header: "Tindakan", cell: (r) => <Pill tone={r.action === "Hapus" ? "danger" : r.action === "Anonimkan" ? "warning" : "info"}>{r.action}</Pill> },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="ropa" className="mt-4">
          <Section title="Catatan aktivitas pemrosesan" description="Pengendali wajib merekam seluruh kegiatan pemrosesan (Pasal 31)">
            <DataTable
              rows={ropa}
              unit="aktivitas"
              filter={{
                search: (r) => `${r.activity} ${r.dataCategories} ${r.purpose}`,
                searchPlaceholder: "Cari aktivitas / data...",
                filters: [
                  { key: "specific", label: "Jenis data", get: (r) => (r.specific ? "Data spesifik" : "Data umum") },
                  { key: "legalBasis", label: "Dasar hukum", get: (r) => r.legalBasis },
                ],
              }}
              rowKey={(r) => r.id}
              columns={[
                { header: "Aktivitas", cell: (r) => <div><p className="font-medium">{r.activity}</p><p className="text-[10px] text-muted-foreground">{r.purpose}</p></div> },
                { header: "Data", cell: (r) => <div className="text-xs">{r.dataCategories}{r.specific && <Pill tone="danger" className="ml-1">Spesifik</Pill>}</div> },
                { header: "Subjek", cell: (r) => <span className="text-xs">{r.subjects}</span> },
                { header: "Dasar hukum", cell: (r) => <span className="text-xs flex items-center gap-1"><Scale className="h-3 w-3" />{r.legalBasis}</span> },
                { header: "Prosesor", cell: (r) => <span className="text-xs text-muted-foreground">{r.processors}</span> },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="incident" className="mt-4 space-y-3">
          <div className="flex items-start gap-3 rounded-xl border bg-amber-50 dark:bg-amber-950/20 border-amber-200 p-4 text-sm">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
            <p className="text-amber-800 dark:text-amber-300">
              Jika terjadi kegagalan pelindungan data, pemberitahuan tertulis kepada subjek data dan lembaga wajib dikirim paling lambat <b>{BREACH_NOTICE_HOURS / 24}×24 jam</b> (Pasal 46),
              memuat data yang terungkap, kapan & bagaimana terjadi, serta upaya penanganan.
            </p>
          </div>
          <Section title="Log insiden">
            <DataTable
              rows={incidents}
              unit="insiden"
              filter={{
                search: (i) => `${i.title} ${i.dataTypes}`,
                searchPlaceholder: "Cari insiden...",
                filters: [
                  { key: "severity", label: "Tingkat", get: (i) => i.severity },
                  { key: "status", label: "Status", get: (i) => i.status },
                ],
                dateRange: { label: "Terdeteksi", get: (i) => i.detectedAt },
              }}
              rowKey={(i) => i.id}
              columns={[
                { header: "Terdeteksi", cell: (i) => <span className="text-xs whitespace-nowrap">{fmtDateTime(i.detectedAt)}</span> },
                { header: "Insiden", cell: (i) => <div><p className="font-medium text-sm">{i.title}</p><p className="text-[10px] text-muted-foreground">{i.dataTypes} · {i.affected} subjek</p></div> },
                { header: "Tingkat", cell: (i) => <Pill tone={i.severity === "Tinggi" ? "danger" : i.severity === "Sedang" ? "warning" : "info"}>{i.severity}</Pill> },
                { header: "Pemberitahuan", cell: (i) => i.notifiedAt ? <span className="text-xs">{fmtDateTime(i.notifiedAt)}</span> : <Pill tone="danger">Belum</Pill> },
                { header: "Status", cell: (i) => <Pill tone={i.status === "Ditutup" ? "success" : "warning"}>{i.status}</Pill> },
              ]}
            />
          </Section>
        </TabsContent>
      </Tabs>

      <Dialog open={!!handle} onOpenChange={(o) => !o && setHandle(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle className="flex items-center gap-2"><FileCheck2 className="h-4 w-4" />{handle && rightLabel(handle.right)}</DialogTitle></DialogHeader>
          {handle && (
            <div className="space-y-3 text-sm">
              <p><b>{handle.requester}</b> ({handle.relation}) untuk data <b>{handle.subject}</b></p>
              <p className="text-muted-foreground">{handle.detail}</p>
              <ol className="text-xs list-decimal pl-5 space-y-1 text-muted-foreground">
                <li>Verifikasi identitas pemohon (cocokkan akun portal / dokumen).</li>
                <li>Kumpulkan/ubah/hapus data di semua modul terkait — termasuk backup saat jatuh tempo retensi.</li>
                <li>Kirim jawaban tertulis kepada pemohon dan catat tindakan di bawah.</li>
              </ol>
              <div className="space-y-1.5"><Label>Tindakan / alasan</Label><Textarea rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} /></div>
            </div>
          )}
          <DialogFooter className="flex-wrap gap-2">
            {handle?.status === "Baru" && <Button variant="outline" onClick={() => handle && advance(handle, "Diverifikasi")}>Identitas terverifikasi</Button>}
            <Button variant="outline" onClick={() => handle && advance(handle, "Ditolak")}>Tolak</Button>
            <Button onClick={() => handle && advance(handle, "Selesai")}>Selesaikan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default DataProtection;
