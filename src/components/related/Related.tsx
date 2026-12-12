import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Landmark, MessageCircle, Phone, Receipt, User, Users } from "lucide-react";
import { usePermissions } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { formatRupiah } from "@/lib/finance";
import { waNumber } from "@/lib/admissionSettings";
import { studentStore, type StudentRecord } from "@/data/studentStore";
import { guardianStore, type GuardianRow } from "@/data/schoolData";
import { billStore } from "@/data/financeData";
import { virtualAccountStore } from "@/data/admissionData";
import { guardianLink, studentLink } from "@/lib/links";

/*
 * Related records shown inside detail windows, so staff can move between a santri, their wali, their VA and their
 * bills without searching again. Each piece reads only data the signed-in role may see.
 */

const grouped = (va: string) => va.replace(/(\d{4})(?=\d)/g, "$1 ");

export function RelatedSection({ title, icon: Icon, children }: { title: string; icon: typeof User; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {title}
      </h3>
      {children}
    </section>
  );
}

export function RelatedLink({ to, children, external }: { to: string; children: ReactNode; external?: boolean }) {
  const cls = "inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:border-primary/40 hover:bg-primary/5 hover:text-primary";
  return external ? (
    <a href={to} target="_blank" rel="noreferrer" className={cls}>{children}</a>
  ) : (
    <Link to={to} className={cls}>{children}</Link>
  );
}

/** WhatsApp and phone links for a number as stored (0812…). */
export function ContactLinks({ phone }: { phone?: string }) {
  if (!phone) return null;
  return (
    <>
      <RelatedLink to={`https://wa.me/${waNumber(phone)}`} external><MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp</RelatedLink>
      <RelatedLink to={`tel:${phone.replace(/[^\d+]/g, "")}`} external><Phone className="h-3.5 w-3.5" aria-hidden="true" /> Telepon</RelatedLink>
    </>
  );
}


/** The santri's permanent virtual account, or a note that none exists yet. */
function VaLine({ nis }: { nis: string }) {
  const va = useStore(virtualAccountStore).find((v) => v.nis === nis);
  if (!va) return <p className="text-xs text-muted-foreground">Belum punya Virtual Account.</p>;
  return (
    <p className="text-sm">
      <span className="text-xs text-muted-foreground">VA {va.bankName} </span>
      <span className="font-mono font-semibold">{grouped(va.vaNumber)}</span>
      {va.credit > 0 && <span className="ml-2 text-xs text-muted-foreground">kredit {formatRupiah(va.credit)}</span>}
    </p>
  );
}

/** Open bills of a santri, with a link to them. */
function BillLine({ nis }: { nis: string }) {
  const open = useStore(billStore).filter((b) => b.nis === nis && b.status !== "Lunas");
  const total = open.reduce((s, b) => s + (Number(b.total) || 0), 0);
  return (
    <p className="text-xs text-muted-foreground">
      {open.length ? <><span className="font-semibold text-destructive">{open.length} tagihan belum lunas</span> · {formatRupiah(total)}</> : "Semua tagihan lunas."}
    </p>
  );
}

/** One santri as a row: name, class and room, VA, bills, and links to their pages. */
export function StudentCard({ student }: { student: StudentRecord }) {
  const { can } = usePermissions();
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">{student.name} <span className="font-mono text-xs text-muted-foreground">NIS {student.nis}</span></p>
        <p className="text-xs text-muted-foreground">{[student.class, student.room, student.branch, student.status].filter(Boolean).join(" · ")}</p>
      </div>
      <VaLine nis={student.nis} />
      {can("bills.view") && <BillLine nis={student.nis} />}
      <div className="flex flex-wrap gap-1.5">
        {can("students.view") && <RelatedLink to={studentLink(student)}><User className="h-3.5 w-3.5" aria-hidden="true" /> Data santri</RelatedLink>}
        {can("bills.view") && <RelatedLink to={`/bills?q=${encodeURIComponent(student.nis)}`}><Receipt className="h-3.5 w-3.5" aria-hidden="true" /> Tagihan</RelatedLink>}
        {can("savings.view") && <RelatedLink to={`/savings?q=${encodeURIComponent(student.nis)}`}><Landmark className="h-3.5 w-3.5" aria-hidden="true" /> Tabungan</RelatedLink>}
      </div>
    </div>
  );
}

/** The children a guardian is linked to (by NIS, or by name for older rows). */
export function GuardianChildren({ guardian }: { guardian: GuardianRow & { childrenNis?: string[] } }) {
  const students = useStore(studentStore);
  const nisList = Array.isArray(guardian.childrenNis) ? guardian.childrenNis : [];
  const names = String(guardian.children ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const kids = students.filter((s) => nisList.includes(s.nis) || (!nisList.length && names.includes(s.name)));
  return (
    <RelatedSection title={`Anak (${kids.length})`} icon={Users}>
      {kids.length ? kids.map((k) => <StudentCard key={k.nis} student={k} />) : <p className="text-sm text-muted-foreground">Belum ada santri yang tertaut.</p>}
      <div className="flex flex-wrap gap-1.5 pt-1"><ContactLinks phone={guardian.phone} /></div>
    </RelatedSection>
  );
}

/** A santri's wali, found through the guardian's children list. */
function StudentGuardian({ student }: { student: StudentRecord }) {
  const guardians = useStore(guardianStore) as (GuardianRow & { childrenNis?: string[] })[];
  const g = guardians.find((x) => (Array.isArray(x.childrenNis) && x.childrenNis.includes(student.nis)) || String(x.children ?? "").split(",").map((s) => s.trim()).includes(student.name));
  const fallback = student as StudentRecord & { guardianName?: string; guardianPhone?: string };
  return (
    <RelatedSection title="Wali santri" icon={Users}>
      {g ? (
        <div className="space-y-2 rounded-lg border p-3">
          <p className="font-medium">{g.name}</p>
          <p className="text-xs text-muted-foreground">{[g.phone, g.email, g.address].filter(Boolean).join(" · ")}</p>
          <div className="flex flex-wrap gap-1.5">
            <RelatedLink to={guardianLink(g)}><User className="h-3.5 w-3.5" aria-hidden="true" /> Data wali <ArrowUpRight className="h-3 w-3" aria-hidden="true" /></RelatedLink>
            <ContactLinks phone={g.phone} />
          </div>
        </div>
      ) : fallback.guardianName ? (
        <p className="text-sm">{fallback.guardianName} <span className="text-muted-foreground">{fallback.guardianPhone}</span> <span className="text-xs text-muted-foreground">(belum ada data wali)</span></p>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada wali yang tertaut.</p>
      )}
    </RelatedSection>
  );
}

/** Everything linked to a santri: wali, VA, bills and quick links. */
export function StudentRelated({ student }: { student: StudentRecord }) {
  const { can } = usePermissions();
  return (
    <div className="space-y-4">
      {can("guardians.view") && <StudentGuardian student={student} />}
      <RelatedSection title="Keuangan" icon={Landmark}>
        <div className="space-y-1.5 rounded-lg border p-3">
          <VaLine nis={student.nis} />
          {can("bills.view") && <BillLine nis={student.nis} />}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {can("bills.view") && <RelatedLink to={`/bills?q=${encodeURIComponent(student.nis)}`}><Receipt className="h-3.5 w-3.5" aria-hidden="true" /> Tagihan</RelatedLink>}
            {can("savings.view") && <RelatedLink to={`/savings?q=${encodeURIComponent(student.nis)}`}><Landmark className="h-3.5 w-3.5" aria-hidden="true" /> Tabungan</RelatedLink>}
            {can("pocket_money.view") && <RelatedLink to={`/pocket-money?q=${encodeURIComponent(student.nis)}`}>Uang saku</RelatedLink>}
          </div>
        </div>
      </RelatedSection>
    </div>
  );
}
