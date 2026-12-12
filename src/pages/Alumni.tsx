import { useState } from "react";
import { Briefcase, Eye, GraduationCap, MapPin, Users } from "lucide-react";
import { DataTable, MiniStat, PageShell, Pill, Section } from "@/components/kit";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ContactLinks, RelatedLink, RelatedSection } from "@/components/related/Related";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { alumniStore, type Alumnus } from "@/data/complianceData";
import { studentStore } from "@/data/studentStore";

/** Alumni detail: every field, contact links and the santri record it came from. */
function AlumnusDetail({ a, onClose }: { a: Alumnus | null; onClose: () => void }) {
  const { can } = usePermissions();
  return (
    <Dialog open={!!a} onOpenChange={(o) => !o && onClose()}>
      {a && (
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base">Alumni: {a.name}</DialogTitle>
            <DialogDescription className="text-xs">Data lengkap lulusan dan tautan ke data terkait.</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              ["NIS", a.nis],
              ["Jenis kelamin", a.gender === "L" ? "Laki-laki" : "Perempuan"],
              ["Cabang", a.branch],
              ["Angkatan", `${a.entryYear}–${a.graduationYear}`],
              ["Kegiatan", a.activity],
              ["Institusi / tempat", a.institution],
              ["Kota", a.city],
              ["Telepon", a.phone || "-"],
              ["Izin tampil di direktori", a.directoryConsent ? "Ya" : "Tidak"],
            ].map(([k, v]) => (
              <div key={k} className="space-y-1">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{k}</dt>
                <dd className="text-sm font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t pt-4">
            <RelatedSection title="Tautan" icon={Users}>
              <div className="flex flex-wrap gap-1.5">
                <ContactLinks phone={a.phone} />
                {can("students.view") && <RelatedLink to={`/students?q=${encodeURIComponent(a.nis)}`}>Riwayat data santri</RelatedLink>}
              </div>
            </RelatedSection>
          </div>
          <DialogFooter><Button variant="secondary" size="sm" onClick={onClose}>Tutup</Button></DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

const Alumni = () => {
  const { scope } = useBranch();
  const alumni = scope(useStore(alumniStore), (a) => a.branch);
  // Santri promoted to alumni at year-end live in the students list with status "Alumni".
  const graduated = scope(useStore(studentStore), (s) => s.branch).filter((s) => s.status === "Alumni" && !alumni.some((a) => a.nis === s.nis));
  const [detail, setDetail] = useState<Alumnus | null>(null);
  const rows: Alumnus[] = [
    ...alumni,
    ...graduated.map((s) => ({
      id: `S-${s.nis}`, nis: s.nis, name: s.name, gender: s.gender as "L" | "P", branch: s.branch, entryYear: String(s.year ?? ""),
      graduationYear: String((s as { graduationYear?: string }).graduationYear ?? ""), activity: "Lainnya" as const, institution: "-", city: "-",
      directoryConsent: false, phone: String((s as { guardianPhone?: string }).guardianPhone ?? ""),
    })),
  ];
  const byActivity = (k: string) => rows.filter((a) => a.activity === k).length;

  return (
    <PageShell title="Alumni / Alumni Directory" subtitle="Jejaring lulusan pesantren: kegiatan, institusi, dan kontak">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={Users} label="Total alumni" value={rows.length} />
        <MiniStat icon={GraduationCap} label="Melanjutkan kuliah" value={byActivity("Kuliah")} tone="info" />
        <MiniStat icon={Briefcase} label="Bekerja / wirausaha" value={byActivity("Bekerja") + byActivity("Wirausaha")} tone="success" />
        <MiniStat icon={MapPin} label="Mengabdi di pondok" value={byActivity("Mengabdi")} tone="primary" />
      </div>

      <Section title="Direktori alumni">
        <DataTable
          rows={rows}
          unit="alumni"
          filter={{
            urlSearch: true,
            search: (a) => `${a.name} ${a.nis} ${a.institution} ${a.city} ${a.phone}`,
            searchPlaceholder: "Cari nama / NIS / kampus / kota...",
            filters: [
              { key: "graduationYear", label: "Angkatan lulus", get: (a) => a.graduationYear },
              { key: "activity", label: "Kegiatan", get: (a) => a.activity },
              { key: "city", label: "Kota", get: (a) => a.city },
              { key: "gender", label: "L/P", get: (a) => a.gender },
              { key: "consent", label: "Izin direktori", get: (a) => (a.directoryConsent ? "Ya" : "Tidak") },
              { key: "branch", label: "Cabang", get: (a) => a.branch },
            ],
          }}
          rowKey={(a) => a.id}
          columns={[
            { header: "Nama", cell: (a) => <div><p className="font-medium">{a.name}</p><p className="text-[10px] text-muted-foreground">NIS {a.nis} · {a.branch}</p></div> },
            { header: "Angkatan", cell: (a) => <span className="text-xs">{a.entryYear}–{a.graduationYear || "?"}</span> },
            { header: "Kegiatan", cell: (a) => <div><Pill tone="info">{a.activity}</Pill><p className="text-[11px] text-muted-foreground mt-0.5">{a.institution}</p></div> },
            { header: "Kota", cell: (a) => a.city },
            { header: "Kontak", cell: (a) => <span className="font-mono text-xs">{a.phone || "-"}</span> },
            {
              header: "",
              cell: (a) => (
                <button type="button" onClick={() => setDetail(a)} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary hover:bg-primary/10" aria-label={`Lihat detail ${a.name}`}>
                  <Eye className="h-4 w-4" aria-hidden="true" /> Detail
                </button>
              ),
            },
          ]}
        />
      </Section>
      <AlumnusDetail a={detail} onClose={() => setDetail(null)} />
    </PageShell>
  );
};

export default Alumni;
