import { initialsOf, testimonialStore } from "@/data/homeContentData";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePublicGallery, usePublishedNews } from "@/data/schoolData";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Quote,
} from "lucide-react";
import { programCategories, programStore } from "@/data/programsData";
import { useStore } from "@/lib/store";
import { programNotice, useAdmissionWindow, useProgramAdmissions } from "@/lib/admissions";
import { ProgramDetailDialog } from "@/components/home/ProgramDetailDialog";
import { getIconComponent } from "@/lib/iconMap";
import { cn } from "@/lib/utils";
import { Hero } from "@/components/home/Hero";
import { StatsBar } from "@/components/home/StatsBar";
import { ContactSection } from "@/components/home/ContactSection";
import { aboutStore, facilitiesStore, facilityItemsStore, resolveHomeImage, withAboutDefaults, withFacilitiesDefaults } from "@/data/homeContentData";
import { AdmissionCta } from "@/components/home/AdmissionCta";
import { ArchFrame, KhatamPattern } from "@/components/home/ornaments";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";
import { EASE_OUT } from "@/lib/motion";
import { Eyebrow, FadeImage, NewsCard, NewsMeta, SectionHeading } from "@/components/site/SiteBlocks";
import { Lightbox } from "@/components/site/Lightbox";


// ─── Data ────────────────────────────────────────────





// ─── Animation variants ────────────────────────────────
const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.6, ease: EASE_OUT },
  }),
};

// ─── About ─────────────────────────────────────────────
/** Renders the title with the admin-chosen phrase in green (only if it really occurs in the title). */
function HighlightedTitle({ title, highlight }: { title: string; highlight: string }) {
  const at = highlight ? title.indexOf(highlight) : -1;
  if (at < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, at)}
      <span className="italic text-primary">{highlight}</span>
      {title.slice(at + highlight.length)}
    </>
  );
}

function AboutSection() {
  const about = withAboutDefaults(useStore(aboutStore));
  const years = Math.max(0, new Date().getFullYear() - about.foundedYear);
  return (
    <section id="about" className="relative overflow-x-clip py-20 lg:py-28" aria-labelledby="about-title">
      <div className="mx-auto grid max-w-7xl items-center gap-16 px-4 lg:grid-cols-12 lg:gap-14 lg:px-8">
        {/* composed photographs */}
        <Reveal className="relative mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
          <div className="relative aspect-[4/5] w-full">
            <div className="absolute inset-x-[10%] bottom-0 top-[12%] rounded-t-full bg-primary/[0.07]" aria-hidden="true" />
            <ArchFrame className="absolute left-0 top-0 h-[88%] w-[78%]">
              <img src={resolveHomeImage(about.mainImage)} alt={about.mainImageAlt} loading="lazy" className="h-full w-full object-cover" />
            </ArchFrame>
            <figure className="absolute bottom-0 right-0 w-[48%] overflow-hidden rounded-2xl border-[6px] border-background bg-card shadow-xl">
              <img src={resolveHomeImage(about.insetImage)} alt={about.insetImageAlt} loading="lazy" className="aspect-square w-full object-cover" />
            </figure>
            <div className="absolute left-[6%] bottom-[6%] rounded-2xl border bg-card/95 px-5 py-4 shadow-lg backdrop-blur-sm">
              <p className="font-display text-4xl font-bold leading-none text-primary">{years}<span className="text-accent">+</span></p>
              <p className="mt-1 text-xs font-medium text-foreground/70">tahun mendidik sejak {about.foundedYear}</p>
            </div>
          </div>
        </Reveal>

        {/* copy */}
        <div className="lg:col-span-7 lg:pl-6">
          <RevealGroup>
            <RevealItem><Eyebrow>Tentang Kami</Eyebrow></RevealItem>
            <RevealItem>
              <h2 id="about-title" className="mt-4 text-balance font-display text-3xl font-bold leading-[1.15] text-foreground md:text-4xl lg:text-[2.75rem]">
                <HighlightedTitle title={about.title} highlight={about.highlight} />
              </h2>
            </RevealItem>
            <RevealItem>
              <p className="mt-5 max-w-2xl text-pretty leading-relaxed text-foreground/70">
                {about.intro}
              </p>
            </RevealItem>

            <RevealItem className="mt-8 grid gap-4 sm:grid-cols-5">
              <div className="relative overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground sm:col-span-2">
                <KhatamPattern className="absolute inset-0 h-full w-full text-white/[0.08]" fadeAt="100% 0%" />
                <div className="relative">
                  <p className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/75">Visi</span>
                    <span lang="ar" dir="rtl" className="font-arabic text-2xl text-accent">رؤية</span>
                  </p>
                  <p className="mt-4 font-display text-lg font-bold leading-snug">
                    {about.vision}
                  </p>
                </div>
              </div>
              <div className="rounded-2xl border bg-card p-6 shadow-card sm:col-span-3">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Misi</span>
                  <span lang="ar" dir="rtl" className="font-arabic text-2xl text-accent">رسالة</span>
                </p>
                <ol className="mt-4 space-y-3">
                  {about.missions.map((m, i) => (
                    <li key={i} className="flex gap-3 text-sm leading-relaxed text-foreground/75">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent/60 font-display text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      {m}
                    </li>
                  ))}
                </ol>
              </div>
            </RevealItem>

            <RevealItem className="mt-8">
              <Button asChild variant="outline" className="h-11 gap-2 px-5">
                <a href="#programs">{about.buttonLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
              </Button>
            </RevealItem>
          </RevealGroup>
        </div>
      </div>
    </section>
  );
}

// ─── Programs ──────────────────────────────────────────
function ProgramsSection() {
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const allPrograms = useStore(programStore);
  const programs = useMemo(
    () => allPrograms.filter((p) => p.status === "Aktif").sort((x, y) => x.order - y.order),
    [allPrograms],
  );
  const reduce = useReducedMotion();
  const admissions = new Map(useProgramAdmissions().map((a) => [a.id, a]));
  const admissionWindow = useAdmissionWindow();

  const filteredPrograms = activeCategory === "Semua" ? programs : programs.filter((p) => p.category === activeCategory);
  const countFor = (cat: string) => (cat === "Semua" ? programs.length : programs.filter((p) => p.category === cat).length);

  return (
    <section id="programs" className="relative isolate overflow-hidden bg-muted/40 py-20 lg:py-28" aria-labelledby="programs-title">
      <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-primary/[0.05]" fadeAt="50% 0%" />
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <SectionHeading
          id="programs-title"
          eyebrow="Program Unggulan"
          title="Kurikulum terintegrasi untuk masa depan"
          description="Santri dibekali ilmu agama yang kuat, penguasaan sains & teknologi, serta keterampilan kepemimpinan."
          className="mb-10 lg:mb-10"
        />

        <Reveal className="mb-10 flex flex-wrap justify-center gap-2" >
          <div role="group" aria-label="Filter kategori program" className="flex flex-wrap justify-center gap-2">
            {programCategories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => { setActiveCategory(cat); setOpenIndex(null); }}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "border-primary bg-primary text-primary-foreground shadow-md" : "bg-card text-foreground/70 hover:border-primary/50 hover:text-foreground",
                  )}
                >
                  {cat}
                  <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", active ? "bg-white/20" : "bg-muted")}>{countFor(cat)}</span>
                </button>
              );
            })}
          </div>
        </Reveal>

        <motion.div layout={!reduce} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <AnimatePresence mode="popLayout" initial={false}>
            {filteredPrograms.map((p, i) => {
              const Icon = getIconComponent(p.iconKey);
              const notice = programNotice(admissions.get(p.id), admissionWindow);
              return (
                <motion.button
                  key={p.id}
                  type="button"
                  aria-haspopup="dialog"
                  layout={!reduce}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
                  transition={{ duration: 0.55, ease: EASE_OUT, delay: Math.min(i, 7) * 0.05 }}
                  onClick={() => setOpenIndex(i)}
                  className="group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-6 text-left shadow-card transition-[box-shadow,border-color] duration-300 hover:border-primary/30 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-accent transition-transform duration-500 group-hover:scale-x-100" aria-hidden="true" />
                  <div className="mb-5 flex items-start justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    {p.badge && (
                      <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[hsl(38_70%_28%)] dark:text-accent">
                        {p.badge}
                      </span>
                    )}
                  </div>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-wider text-primary/80">
                    {p.category}
                    {/* Live registration status for this program (from the schedule in the admin panel). */}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 normal-case tracking-normal",
                        notice.tone === "open" ? "text-success" : notice.tone === "soon" ? "text-[hsl(38_70%_30%)] dark:text-accent" : "text-muted-foreground",
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", notice.tone === "open" ? "bg-success" : notice.tone === "soon" ? "bg-accent" : "bg-muted-foreground/50")} aria-hidden="true" />
                      {notice.short}
                    </span>
                  </span>
                  <h3 className="mt-1 font-display text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary">{p.title}</h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground/65">{p.description}</p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-primary">
                    Detail program <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </motion.div>

        <ProgramDetailDialog programs={filteredPrograms} index={openIndex} onIndex={setOpenIndex} onClose={() => setOpenIndex(null)} />
      </div>
    </section>
  );
}

// ─── Facilities ────────────────────────────────────────
function FacilitiesSection() {
  const content = withFacilitiesDefaults(useStore(facilitiesStore));
  const allItems = useStore(facilityItemsStore);
  const items = useMemo(() => allItems.filter((f) => f.status === "Aktif").sort((a, b) => a.order - b.order), [allItems]);
  return (
    <section className="py-20 lg:py-28" aria-labelledby="facilities-title">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 lg:grid-cols-2 lg:px-8">
        <div>
          <SectionHeading
            id="facilities-title"
            align="left"
            eyebrow="Fasilitas"
            title={content.title}
            description={content.description}
            className="mb-8 lg:mb-8"
          />
          <RevealGroup as="ul" className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {items.map((f) => {
              const Icon = getIconComponent(f.iconKey);
              return (
              <RevealItem as="li" key={f.id} className="flex gap-4 border-t py-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-semibold text-foreground">{f.title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-foreground/65">{f.desc}</p>
                </div>
              </RevealItem>
              );
            })}
          </RevealGroup>
        </div>
        {/* Leaf-cut photographs: opposite corners swept, layered with a gold offset outline for depth. */}
        <RevealGroup className="relative mx-auto aspect-[6/5] w-full max-w-xl lg:max-w-none">
          <div className="absolute right-[4%] top-[10%] h-[72%] w-[62%] rounded-full bg-primary/[0.07] blur-2xl" aria-hidden="true" />
          <span
            className="absolute left-[3%] top-[4%] h-[78%] w-[62%] rounded-2xl rounded-br-[4.5rem] rounded-tl-[4.5rem] border border-accent/60 sm:rounded-br-[7rem] sm:rounded-tl-[7rem]"
            aria-hidden="true"
          />
          <RevealItem className="absolute left-0 top-0 h-[78%] w-[62%]">
            <figure className="relative h-full w-full overflow-hidden rounded-2xl rounded-br-[4.5rem] rounded-tl-[4.5rem] shadow-xl ring-1 ring-black/5 sm:rounded-br-[7rem] sm:rounded-tl-[7rem]">
              <FadeImage src={resolveHomeImage(content.mainImage)} alt={content.mainCaption || "Fasilitas pesantren"} className="absolute inset-0" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" aria-hidden="true" />
              <figcaption className="absolute bottom-4 left-4 empty:hidden rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-foreground backdrop-blur sm:bottom-6 sm:left-6">
                {content.mainCaption}
              </figcaption>
            </figure>
          </RevealItem>
          <RevealItem className="absolute right-[6%] top-[3%] w-[22%]">
            <figure className="aspect-square overflow-hidden rounded-full border-4 border-background shadow-lg">
              <FadeImage src={resolveHomeImage(content.roundImage)} alt="" className="h-full w-full" />
            </figure>
          </RevealItem>
          <RevealItem className="absolute bottom-0 right-0 h-[60%] w-[46%]">
            <figure className="relative h-full w-full overflow-hidden rounded-2xl rounded-bl-[3.5rem] rounded-tr-[3.5rem] border-[6px] border-background shadow-2xl sm:rounded-bl-[5rem] sm:rounded-tr-[5rem]">
              <FadeImage src={resolveHomeImage(content.secondaryImage)} alt={content.secondaryCaption || "Fasilitas pesantren"} className="absolute inset-0" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" aria-hidden="true" />
              <figcaption className="absolute bottom-3 right-3 empty:hidden rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-foreground backdrop-blur sm:bottom-5 sm:right-5">
                {content.secondaryCaption}
              </figcaption>
            </figure>
          </RevealItem>
          {content.statValue && (
          <RevealItem className="absolute bottom-[4%] left-[6%] hidden sm:block">
            <div className="flex items-center gap-3 rounded-2xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur-sm">
              <span className="font-display text-3xl font-bold leading-none text-primary">{content.statValue}<span className="ml-0.5 font-sans text-sm font-semibold text-accent">{content.statUnit}</span></span>
              <span className="max-w-[9rem] text-xs leading-snug text-foreground/70">{content.statLabel}</span>
            </div>
          </RevealItem>
          )}
        </RevealGroup>
      </div>
    </section>
  );
}

// ─── Gallery preview ───────────────────────────────────
function GalleryPreview() {
  const galleryItems = usePublicGallery().slice(0, 6);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  return (
    <section id="gallery" className="relative isolate overflow-hidden bg-muted/40 py-20 lg:py-28" aria-labelledby="gallery-title">
      <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-primary/[0.05]" fadeAt="0% 100%" />
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <SectionHeading
          id="gallery-title"
          align="left"
          eyebrow="Galeri"
          title="Momen & kegiatan pesantren"
          description="Sekilas suasana kehidupan santri — dari halaqah subuh hingga olahraga sore."
          action={
            <Button asChild variant="outline" className="h-11 gap-2 px-5">
              <Link to="/gallery">Lihat semua galeri <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </Button>
          }
        />
        <RevealGroup className="grid auto-rows-[9rem] grid-cols-2 gap-3 sm:auto-rows-[11rem] md:grid-cols-4 lg:auto-rows-[13rem] lg:gap-4">
          {galleryItems.map((item, i) => (
            <RevealItem
              key={item.title}
              className={cn(i === 0 && "col-span-2 row-span-2", i === 3 && "md:col-span-2")}
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(i)}
                aria-label={`Buka foto ${item.title}`}
                className="group relative block h-full w-full overflow-hidden rounded-2xl text-left shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <FadeImage src={item.src} alt={item.title} className="absolute inset-0" imgClassName="duration-700 group-hover:scale-[1.05]" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden="true" />
                <span className="absolute inset-x-0 bottom-0 p-4 lg:p-5">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">{item.category}</span>
                  <span className={cn("mt-0.5 block font-semibold text-white", i === 0 ? "font-display text-xl lg:text-2xl" : "text-sm lg:text-base")}>{item.title}</span>
                  {i === 0 && <span className="mt-1 hidden max-w-sm text-sm text-white/75 md:block">{item.description}</span>}
                </span>
              </button>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
      <Lightbox items={galleryItems} index={lightboxIndex} onClose={() => setLightboxIndex(null)} onIndex={setLightboxIndex} />
    </section>
  );
}

// ─── News preview ──────────────────────────────────────
function NewsPreview() {
  const newsItems = usePublishedNews().slice(0, 3);
  const [featured, ...rest] = newsItems;
  return (
    <section id="news" className="py-20 lg:py-28" aria-labelledby="news-title">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <SectionHeading
          id="news-title"
          align="left"
          eyebrow="Berita & Pengumuman"
          title="Kabar terbaru dari pesantren"
          action={
            <Link to="/news" className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Lihat semua berita <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <div className="grid gap-6 lg:grid-cols-12">
          {featured && (
            <Reveal className="lg:col-span-7">
              <Link
                to={`/news/${featured.id}`}
                className="group relative flex h-full min-h-[22rem] overflow-hidden rounded-2xl shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <FadeImage src={featured.image} alt="" className="absolute inset-0" imgClassName="group-hover:scale-[1.04]" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" aria-hidden="true" />
                <div className="relative mt-auto p-6 lg:p-8">
                  <NewsMeta news={featured} light />
                  <h3 className="mt-3 max-w-xl text-balance font-display text-2xl font-bold leading-snug text-white lg:text-3xl">{featured.title}</h3>
                  <p className="mt-2 line-clamp-2 max-w-xl text-sm leading-relaxed text-white/80">{featured.excerpt}</p>
                </div>
              </Link>
            </Reveal>
          )}
          <RevealGroup className="grid gap-6 lg:col-span-5">
            {rest.map((news) => (
              <RevealItem key={news.id}>
                <NewsCard news={news} compact />
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </div>
    </section>
  );
}

// ─── Main Page ─────────────────────────────────────────
const Index = () => {
  const allTestimonials = useStore(testimonialStore);
  const testimonials = useMemo(
    () => allTestimonials.filter((t) => t.status === "Aktif").sort((a, b) => a.order - b.order),
    [allTestimonials],
  );
  return (
    <div className="bg-background">
      {/* ─── Hero Carousel ─── */}
      <Hero />

      <StatsBar />

      <AboutSection />
      <ProgramsSection />
      <FacilitiesSection />
      <GalleryPreview />
      <NewsPreview />


      {/* ─── Testimonials (Admin › Konten Beranda › Testimoni) ─── */}
      {testimonials.length > 0 && (
      <section className="py-20 lg:py-28 bg-muted/30 islamic-pattern-arabesque">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="text-center mb-14">
            <span className="text-xs font-semibold uppercase tracking-widest text-primary mb-3 block">Testimoni</span>
            <h2 className="font-display text-3xl lg:text-4xl font-bold leading-[1.15] text-foreground mb-4">
              Apa Kata Mereka
            </h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <motion.div
                key={t.id}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="rounded-2xl border bg-card p-7 shadow-card"
              >
                <Quote className="h-8 w-8 text-primary/20 mb-4" />
                <p className="text-sm text-muted-foreground leading-relaxed mb-6 italic">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full gradient-primary flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-primary-foreground">{initialsOf(t.name)}</span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.role}</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      )}

      <AdmissionCta />

      <ContactSection />

    </div>
  );
};

export default Index;
