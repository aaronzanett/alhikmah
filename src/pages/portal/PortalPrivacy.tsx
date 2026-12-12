import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Download, FileQuestion, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { DataList, Pill, Section } from "@/components/kit";
import { useChild } from "@/hooks/use-child";
import { newId, useStore } from "@/lib/store";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { DATA_SUBJECT_RIGHTS, DSR_SLA_HOURS, type DataSubjectRight } from "@/lib/pdp";
import { consentStore, dsrStore, type ConsentRecord } from "@/data/complianceData";
import { tahfidzLogStore } from "@/data/tahfidzData";
import { violationStore } from "@/data/disciplineData";
import { leaveStore } from "@/data/leaveData";
import { clinicStore } from "@/data/clinicData";
import { pocketAccountStore, pocketTxStore } from "@/data/pocketMoneyData";
import { attendanceStore } from "@/data/attendanceData";

const PURPOSES: ConsentRecord["purpose"][] = ["Pemrosesan data akademik & asrama", "Publikasi foto/kegiatan", "Notifikasi WhatsApp"];

const PortalPrivacy = () => {
  const { child, nis, guardianName } = useChild();
  const consents = useStore(consentStore).filter((c) => c.nis === nis);
  const requests = useStore(dsrStore).filter((r) => r.subject === child?.name);
  const [right, setRight] = useState<DataSubjectRight>("akses");
  const [detail, setDetail] = useState("");

  const latest = (p: ConsentRecord["purpose"]) => consents.filter((c) => c.purpose === p).sort((a, b) => b.at.localeCompare(a.at))[0];

  const toggle = (p: ConsentRecord["purpose"], granted: boolean) => {
    if (!child) return;
    consentStore.set((prev) => [{
      id: newId("CNS"), subject: child.name, nis, branch: child.branch, givenBy: guardianName, purpose: p, granted, at: new Date().toISOString(), channel: "Portal Wali",
    }, ...prev]);
    toast.success(granted ? "Persetujuan diberikan" : "Persetujuan ditarik", { description: "Perubahan berlaku sejak sekarang dan tercatat." });
  };

  /** Data portability (Pasal 13): machine-readable export of the child's records. */
  const download = () => {
    if (!child) return;
    const payload = {
      generatedAt: new Date().toISOString(),
      subject: child,
      tahfidz: tahfidzLogStore.get().filter((x) => x.nis === nis),
      attendance: attendanceStore.get().filter((x) => x.nis === nis),
      discipline: violationStore.get().filter((x) => x.nis === nis),
      leave: leaveStore.get().filter((x) => x.nis === nis),
      clinic: clinicStore.get().filter((x) => x.nis === nis),
      pocketMoney: { account: pocketAccountStore.get().find((x) => x.nis === nis), transactions: pocketTxStore.get().filter((x) => x.nis === nis) },
      consents,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `data-pribadi-${nis}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Salinan data diunduh");
  };

  const submit = () => {
    if (!child || !detail.trim()) return toast.error("Jelaskan permintaan Anda");
    dsrStore.set((prev) => [{
      id: newId("DSR"), receivedAt: new Date().toISOString(), requester: guardianName, relation: "Wali", subject: child.name, branch: child.branch,
      right, detail, status: "Baru",
    }, ...prev]);
    toast.success("Permintaan terkirim", { description: `Pondok wajib menanggapi paling lambat ${DSR_SLA_HOURS / 24}×24 jam.` });
    setDetail("");
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />Privasi & Data Pribadi</h2>
      <p className="text-xs text-muted-foreground">Hak Anda sebagai wali atas data ananda menurut UU No. 27/2022. <Link to="/privacy" className="underline">Baca kebijakan privasi</Link>.</p>

      <Section title="Persetujuan (consent)" description="Anda dapat menarik persetujuan opsional kapan saja">
        <div className="divide-y">
          {PURPOSES.map((p) => {
            const c = latest(p);
            const required = p === "Pemrosesan data akademik & asrama";
            return (
              <div key={p} className="flex items-center justify-between px-5 py-3 gap-3">
                <div>
                  <p className="text-sm">{p}</p>
                  <p className="text-[10px] text-muted-foreground">{required ? "Wajib untuk layanan pendidikan & asrama" : c ? `Terakhir diubah ${fmtDate(c.at)} via ${c.channel}` : "Belum ada pilihan"}</p>
                </div>
                <Switch checked={c?.granted ?? required} disabled={required} onCheckedChange={(v) => toggle(p, v)} aria-label={p} />
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Salinan data" description="Unduh seluruh data ananda dalam format JSON (hak portabilitas)">
        <div className="p-5"><Button variant="outline" onClick={download}><Download className="h-4 w-4 mr-1" />Unduh data saya</Button></div>
      </Section>

      <Section title="Ajukan permintaan" description="Koreksi, penghapusan, pembatasan, atau keberatan">
        <div className="p-5 space-y-3">
          <div className="space-y-1.5">
            <Label>Jenis permintaan</Label>
            <Select value={right} onValueChange={(v) => setRight(v as DataSubjectRight)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{DATA_SUBJECT_RIGHTS.map((r) => <SelectItem key={r.key} value={r.key}>{r.label} ({r.article})</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Detail</Label><Textarea rows={3} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Contoh: nomor HP ayah berubah menjadi ..." /></div>
          <Button onClick={submit}><FileQuestion className="h-4 w-4 mr-1" />Kirim permintaan</Button>
        </div>
        {requests.length > 0 && (
          <div className="border-t">
            <DataList
              rows={requests}
              rowKey={(r) => r.id}
              unit="permintaan"
              filter={{
                filters: [
                  { key: "right", label: "Jenis", get: (r) => DATA_SUBJECT_RIGHTS.find((x) => x.key === r.right)?.label },
                  { key: "status", label: "Status", get: (r) => r.status },
                ],
                dateRange: { label: "Diajukan", get: (r) => r.receivedAt },
              }}
              render={(r) => (
              <div className="flex items-center justify-between px-5 py-3">
                <div><p className="text-sm">{DATA_SUBJECT_RIGHTS.find((x) => x.key === r.right)?.label}</p><p className="text-[10px] text-muted-foreground">{fmtDateTime(r.receivedAt)} · {r.detail}</p></div>
                <Pill tone={r.status === "Selesai" ? "success" : r.status === "Ditolak" ? "danger" : "warning"}>{r.status}</Pill>
              </div>
              )}
            />
          </div>
        )}
      </Section>
    </motion.div>
  );
};

export default PortalPrivacy;
