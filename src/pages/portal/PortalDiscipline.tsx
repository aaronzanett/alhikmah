import { useState } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, ShieldAlert, FileWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DataTable, DataList, MiniStat, Pill, ProgressBar, Section } from "@/components/kit";
import { WarningLetterView } from "@/components/discipline/WarningLetterView";
import { useChild } from "@/hooks/use-child";
import { useStore } from "@/lib/store";
import { fmtDate } from "@/lib/dates";
import { totalPoints, warningLevel } from "@/lib/pesantren";
import { thresholdStore, violationStore, warningLetterStore, type WarningLetter } from "@/data/disciplineData";

const PortalDiscipline = () => {
  const { nis } = useChild();
  const records = useStore(violationStore).filter((r) => r.nis === nis && r.status === "Aktif");
  const letters = useStore(warningLetterStore).filter((l) => l.nis === nis);
  const t = useStore(thresholdStore);
  const points = totalPoints(records);
  const level = warningLevel(points, t);
  const [view, setView] = useState<WarningLetter | null>(null);
  const nextThreshold = points < t.SP1 ? t.SP1 : points < t.SP2 ? t.SP2 : t.SP3;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground">Kedisiplinan</h2>

      <div className="bg-card border rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Akumulasi poin pelanggaran</p>
            <p className="text-3xl font-bold">{points}<span className="text-sm text-muted-foreground font-medium"> poin</span></p>
          </div>
          {level ? <Pill tone="danger" className="text-xs px-3 py-1">{level}</Pill> : <Pill tone="success" className="text-xs px-3 py-1">Baik</Pill>}
        </div>
        <ProgressBar value={(points / t.SP3) * 100} tone={level ? "danger" : points >= t.SP1 * 0.6 ? "warning" : "success"} />
        <p className="text-[11px] text-muted-foreground">
          Ambang surat peringatan: SP1 {t.SP1} · SP2 {t.SP2} · SP3 {t.SP3} poin.
          {points < t.SP3 && ` ${nextThreshold - points} poin lagi menuju ${points < t.SP1 ? "SP1" : points < t.SP2 ? "SP2" : "SP3"}.`}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <MiniStat icon={ShieldAlert} label="Pelanggaran" value={records.length} tone="warning" />
        <MiniStat icon={FileWarning} label="Surat peringatan" value={letters.length} tone={letters.length ? "danger" : "muted"} />
        <MiniStat icon={ShieldCheck} label="Status" value={level ?? "Baik"} tone={level ? "danger" : "success"} />
      </div>

      {letters.length > 0 && (
        <Section title="Surat peringatan">
          <DataList
            rows={letters}
            unit="surat"
            filter={{
              filters: [{ key: "level", label: "Level", get: (l) => l.level }],
              dateRange: { label: "Terbit", get: (l) => l.issuedAt },
            }}
            render={(l) => (
              <div key={l.id} className="flex items-center justify-between px-5 py-3">
                <div><p className="text-sm font-medium">{l.level} · {l.number}</p><p className="text-[11px] text-muted-foreground">{fmtDate(l.issuedAt)} · {l.points} poin</p></div>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setView(l)}>Lihat surat</Button>
              </div>
            )}
          />
        </Section>
      )}

      <Section title="Riwayat pelanggaran" description="Hubungi musyrif melalui menu Pesan bila ada pertanyaan">
        <DataTable
          rows={records}
          unit="catatan"
          filter={{
            search: (r) => `${r.violation} ${r.description}`,
            searchPlaceholder: "Cari pelanggaran...",
            filters: [
              { key: "category", label: "Kategori", get: (r) => r.category },
              { key: "violation", label: "Pelanggaran", get: (r) => r.violation },
            ],
            dateRange: { get: (r) => r.date },
          }}
          rowKey={(r) => r.id}
          empty={<p className="p-6 text-center text-sm text-muted-foreground">Alhamdulillah, tidak ada catatan pelanggaran.</p>}
          columns={[
            { header: "Tanggal", cell: (r) => <span className="text-xs whitespace-nowrap">{fmtDate(r.date, "d MMM")}</span> },
            { header: "Pelanggaran", cell: (r) => <div><p className="text-sm">{r.violation}</p><p className="text-[10px] text-muted-foreground">{r.description}</p></div> },
            { header: "Poin", cell: (r) => <span className="font-semibold">+{r.points}</span>, className: "text-right" },
          ]}
        />
      </Section>

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Surat Peringatan</DialogTitle></DialogHeader>
          {view && <WarningLetterView letter={view} records={records} />}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default PortalDiscipline;
