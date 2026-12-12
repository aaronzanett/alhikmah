import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KhatamPattern } from "@/components/home/ornaments";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { useAdmissionWindow } from "@/lib/admissions";
import { fmtDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Homepage call-to-action: invitation copy on the left, the live admission timeline on the right. */
export function AdmissionCta() {
  const w = useAdmissionWindow();
  const wave = w.wave;

  const lead =
    w.state === "open" && wave
      ? `${wave.wave} program ${wave.program} dibuka hingga ${fmtDate(wave.periodEnd, "d MMMM yyyy")}. Kuota tiap gelombang terbatas.`
      : w.state === "upcoming" && wave
        ? `${wave.wave} program ${wave.program} dibuka mulai ${fmtDate(wave.periodStart, "d MMMM yyyy")}. Siapkan berkas ananda dari sekarang.`
        : `Jadwal penerimaan TA ${w.academicYear} segera diumumkan. Hubungi kami untuk konsultasi dan kunjungan ke pesantren.`;

  const status = w.state === "open" ? "Pendaftaran dibuka" : w.state === "upcoming" ? "Segera dibuka" : "Gelombang terakhir";
  const stops = wave
    ? [
        { label: "Pendaftaran", value: `${fmtDate(wave.periodStart, "d MMM")} – ${fmtDate(wave.periodEnd, "d MMM yyyy")}` },
        { label: "Tes seleksi", value: fmtDate(wave.testDate, "d MMM yyyy") },
        { label: "Pengumuman", value: fmtDate(wave.resultDate, "d MMM yyyy") },
      ]
    : [];

  return (
    <section className="py-20 lg:py-28" aria-labelledby="cta-title">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <Reveal className="relative isolate overflow-hidden rounded-[2rem] bg-primary text-primary-foreground shadow-2xl shadow-primary/20">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(90%_120%_at_100%_0%,rgba(255,255,255,0.10)_0%,transparent_55%),radial-gradient(80%_100%_at_0%_100%,rgba(0,0,0,0.28)_0%,transparent_60%)]" aria-hidden="true" />
          <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-white/[0.07]" fadeAt="95% 10%" />
          <span className="absolute inset-3 -z-10 rounded-[1.6rem] border border-white/10 sm:inset-4" aria-hidden="true" />

          <div className="grid items-center gap-10 p-8 sm:p-12 lg:grid-cols-12 lg:gap-14 lg:p-16">
            <RevealGroup className="lg:col-span-7">
              <RevealItem>
                <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/75">
                  <span className="h-px w-8 bg-accent" aria-hidden="true" />
                  Penerimaan santri baru · TA {w.academicYear}
                </p>
              </RevealItem>
              <RevealItem>
                <h2 id="cta-title" className="mt-5 text-balance font-display text-3xl font-bold leading-[1.15] sm:text-4xl lg:text-[2.9rem]">
                  Titipkan ananda di lingkungan yang menumbuhkan <span className="italic text-accent">ilmu dan adab</span>.
                </h2>
              </RevealItem>
              <RevealItem>
                <p className="mt-5 max-w-xl text-pretty leading-relaxed text-primary-foreground/80">{lead}</p>
              </RevealItem>
              <RevealItem className="mt-8 flex flex-col gap-3 sm:flex-row">
                {/* Only while a wave is open; otherwise the consultation button stands alone. */}
                {w.state === "open" && (
                  <Button asChild size="lg" className="h-12 gap-2 bg-accent px-6 text-base font-semibold text-accent-foreground shadow-lg hover:bg-accent/90">
                    <Link to="/registration">Daftar online <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                  </Button>
                )}
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 gap-2 border-white/30 bg-transparent px-6 text-base text-primary-foreground hover:bg-white/10 hover:text-primary-foreground"
                >
                  <a href="#contact"><MessageCircle className="h-4 w-4" aria-hidden="true" /> Konsultasi dulu</a>
                </Button>
              </RevealItem>
              <RevealItem>
                <p className="mt-6 text-sm text-primary-foreground/65">Tim PSB melayani Senin–Sabtu, 07.00–16.00 WIB.</p>
              </RevealItem>
            </RevealGroup>

            {/* live admission card */}
            <Reveal delay={0.15} className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-6 backdrop-blur-sm sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                      {w.state === "open" && <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60 motion-safe:animate-ping" />}
                      <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", w.state === "open" ? "bg-green-400" : "bg-accent")} />
                    </span>
                    {status}
                  </p>
                </div>
                {wave && <p className="mt-1 text-xs text-primary-foreground/65">{wave.wave} · {wave.program}</p>}

                {stops.length > 0 && (
                  <ol className={cn("relative mt-6 space-y-5", w.state === "closed" && "opacity-75")}>
                    <span className="absolute bottom-2 left-[5px] top-2 w-px bg-white/20" aria-hidden="true" />
                    {stops.map((s, i) => (
                      <li key={s.label} className="relative pl-7">
                        <span className={cn("absolute left-0 top-1 h-[11px] w-[11px] rounded-full border-2 border-primary", i === 0 ? "bg-accent" : "bg-white/60")} aria-hidden="true" />
                        <p className="text-[11px] font-medium uppercase tracking-wider text-primary-foreground/60">{s.label}</p>
                        <p className="mt-0.5 font-semibold">{s.value}</p>
                      </li>
                    ))}
                  </ol>
                )}

                <Link
                  to="/registration"
                  className="mt-6 inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Lihat jadwal & syarat lengkap <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </Reveal>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
