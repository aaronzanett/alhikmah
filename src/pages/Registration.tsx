import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useStore } from "@/lib/store";
import { CheckCircle2, CreditCard } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ContinuePaymentDialog } from "@/components/registration/ContinuePayment";
import { RegistrationHero } from "@/components/registration/RegistrationHero";
import { RegistrationSchedule, RegistrationSteps } from "@/components/registration/AdmissionSections";
import { RegistrationFaq } from "@/components/registration/RegistrationFaq";
import { academicYearFor, summarizeAdmissions, useProgramAdmissions } from "@/lib/admissions";
import { cn } from "@/lib/utils";
import {
  costAppliesTo,
  registrationStepsStore,
  requirementStore,
  costStore,
  faqStore,
} from "@/data/registrationData";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: "easeOut" as const },
  }),
};

const rupiahValue = (amount: string) => {
  const num = parseInt(amount.replace(/[^\d]/g, ""), 10);
  return isNaN(num) ? 0 : num;
};
const isMonthly = (note: string) => /per bulan/i.test(note);

const Registration = () => {
  // /registration?bayar=PSB-2026-0001 opens the payment dialog with the number filled in (link in the form's last step).
  const [params] = useSearchParams();
  const payId = params.get("bayar") ?? "";
  const [payOpen, setPayOpen] = useState(!!payId);
  const steps = useStore(registrationStepsStore);
  const faqs = useStore(faqStore);
  const activeFaqs = faqs.filter((f) => f.status === "Aktif").sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const activeSteps = steps.filter((s) => s.status === "Aktif").sort((a, b) => a.step - b.step);
  const activeRequirements = useStore(requirementStore).filter(r => r.status === "Aktif").sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const activeCosts = useStore(costStore).filter(c => c.status === "Aktif").sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const admissions = useProgramAdmissions().filter((p) => !p.orphan);
  const summary = summarizeAdmissions(admissions);

  // Costs can differ per program (program-specific rows and SPP), so the breakdown follows a chosen program.
  const preferred = summary.closingSoonest?.id ?? admissions[0]?.id;
  const [costProgramId, setCostProgramId] = useState<string | undefined>(preferred);
  useEffect(() => {
    if (!costProgramId || !admissions.some((p) => p.id === costProgramId)) setCostProgramId(preferred);
  }, [admissions, costProgramId, preferred]);
  const costProgram = admissions.find((p) => p.id === costProgramId);

  const programCosts = activeCosts.filter((c) => costAppliesTo(c, costProgram?.id));
  const oneOff = programCosts.filter((c) => !isMonthly(c.note));
  const generalMonthly = programCosts.find((c) => isMonthly(c.note));
  const monthly = costProgram?.program?.tuition || generalMonthly?.amount || "";
  const totalCost = oneOff.reduce((sum, c) => sum + rupiahValue(c.amount), 0);
  // Hero shows the lowest starting cost across programs.
  const lowestInitial = admissions.length
    ? Math.min(...admissions.map((p) => activeCosts.filter((c) => costAppliesTo(c, p.id) && !isMonthly(c.note)).reduce((s, c) => s + rupiahValue(c.amount), 0)))
    : totalCost;
  const year = summary.closingSoonest?.current?.periodStart ?? summary.openingNext?.next?.periodStart;

  return (
    <div className="bg-background">

      <RegistrationHero
        programCount={summary.open.length || admissions.length}
        initialCost={lowestInitial}
      />

      {/* Guardians who registered but left before paying come back here. */}
      <section aria-label="Lanjutkan pembayaran" className="border-b bg-muted/30">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Sudah mendaftar tetapi belum membayar?</span> Lanjutkan dengan nomor pendaftaran dan nomor HP wali.
          </p>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setPayOpen(true)}>
            <CreditCard className="h-4 w-4" aria-hidden="true" /> Lanjutkan pembayaran
          </Button>
        </div>
      </section>
      <ContinuePaymentDialog open={payOpen} onOpenChange={setPayOpen} initialId={payId} />

      <RegistrationSteps steps={activeSteps} />
      <RegistrationSchedule />

      {/* Requirements & Costs */}
      <section className="py-20 lg:py-28 islamic-pattern-arabesque">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-start">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-primary mb-3 block">Persyaratan</span>
              <h2 className="font-display text-3xl lg:text-4xl font-bold leading-[1.15] text-foreground mb-5">
                Syarat Pendaftaran
              </h2>
              <p className="text-muted-foreground mb-8 leading-relaxed">
                Siapkan dokumen-dokumen berikut untuk melengkapi proses pendaftaran calon santri baru.
              </p>
              <div className="space-y-3">
                {activeRequirements.map((req, i) => (
                  <motion.div
                    key={req.id}
                    custom={i}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                    variants={fadeUp}
                    className="flex items-start gap-3 rounded-xl border bg-card p-4"
                  >
                    <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span className="text-sm text-foreground">{req.title}</span>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Costs */}
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-primary mb-3 block">Biaya Pendidikan</span>
              <h2 className="font-display text-3xl lg:text-4xl font-bold leading-[1.15] text-foreground mb-5">
                Rincian Biaya
              </h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                Rincian biaya pendidikan{year ? ` untuk tahun ajaran ${academicYearFor(year)}` : ""}. Biaya dapat berbeda di setiap program.
              </p>

              {admissions.length > 1 && (
                <div role="group" aria-label="Pilih program untuk rincian biaya" className="mb-4 flex flex-wrap gap-2">
                  {admissions.map((p) => {
                    const active = p.id === costProgram?.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCostProgramId(p.id)}
                        className={cn(
                          "min-h-10 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card text-foreground/70 hover:border-primary/50 hover:text-foreground",
                        )}
                      >
                        {p.title}
                      </button>
                    );
                  })}
                </div>
              )}

              <div key={costProgram?.id} className="rounded-2xl border bg-card shadow-card overflow-hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300">
                {oneOff.map((cost, i) => (
                  <div key={cost.id} className={`flex items-center justify-between gap-4 p-5 ${i < oneOff.length - 1 ? "border-b" : ""}`}>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{cost.item}</p>
                      <p className="text-xs text-muted-foreground">{cost.note}</p>
                    </div>
                    <span className="text-sm font-bold text-primary whitespace-nowrap">{cost.amount}</span>
                  </div>
                ))}
                <div className="p-5 bg-primary/5 border-t">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-foreground">Total Biaya Awal</span>
                    <span className="text-lg font-extrabold text-primary">
                      Rp {totalCost.toLocaleString("id-ID")}
                    </span>
                  </div>
                  {monthly ? (
                    <div className="mt-3 flex items-center justify-between border-t border-primary/10 pt-3">
                      <span className="text-sm text-foreground/75">SPP bulanan{costProgram ? ` · ${costProgram.title}` : ""}</span>
                      <span className="text-sm font-bold text-foreground">{monthly}</span>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-1">*Belum termasuk SPP bulanan</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <RegistrationFaq items={activeFaqs} />
    </div>
  );
};

export default Registration;
