import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Expand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeImage, PageIntro } from "@/components/site/SiteBlocks";
import { Lightbox } from "@/components/site/Lightbox";
import { EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { usePublicGallery } from "@/data/schoolData";


const categories = ["Semua", "Akademik", "Fasilitas", "Kegiatan"];


const ITEMS_PER_PAGE = 6;

/** Bento rhythm for each page of six: one feature tile, two singles, three wide tiles — fills a 4×3 grid exactly. */
const tileClass = (i: number) => (i % 6 === 0 ? "col-span-2 row-span-2" : i % 6 >= 3 ? "col-span-2" : "");

export default function Gallery() {
  const galleryItems = usePublicGallery();
  const reduce = useReducedMotion();
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [currentPage, setCurrentPage] = useState(1);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const filtered = activeCategory === "Semua" ? galleryItems : galleryItems.filter((g) => g.category === activeCategory);
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const start = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);
  const countFor = (cat: string) => (cat === "Semua" ? galleryItems.length : galleryItems.filter((g) => g.category === cat).length);

  const goTo = (page: number) => {
    setCurrentPage(page);
    gridRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  return (
    <div className="bg-background">
      <PageIntro
        crumb="Galeri"
        eyebrow="Galeri Foto"
        title={<>Momen & kegiatan <span className="text-primary">pesantren</span></>}
        description="Sepotong keseharian santri Al-Hikmah — halaqah Al-Qur'an, kelas, asrama, hingga lapangan olahraga. Ketuk foto untuk melihat lebih dekat."
      >
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          {categories.slice(1).map((c) => (
            <div key={c}>
              <dt className="text-xs text-foreground/60">{c}</dt>
              <dd className="font-display text-2xl font-bold text-foreground">{countFor(c)} <span className="text-sm font-sans font-medium text-foreground/60">foto</span></dd>
            </div>
          ))}
        </dl>
      </PageIntro>

      <section className="py-12 lg:py-16" aria-label="Daftar foto">
        <div ref={gridRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 lg:px-8">
          {/* filters */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div role="group" aria-label="Filter kategori foto" className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => { setActiveCategory(cat); setCurrentPage(1); }}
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
            <p className="text-sm text-foreground/60" aria-live="polite">
              Menampilkan {filtered.length === 0 ? 0 : start + 1}–{start + pageItems.length} dari {filtered.length} foto
            </p>
          </div>

          {/* grid — reserved row heights mean no layout jump while photos load */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${activeCategory}-${currentPage}`}
              className="grid grid-flow-dense auto-rows-[10rem] grid-cols-2 gap-3 sm:auto-rows-[12rem] md:grid-cols-4 lg:auto-rows-[14rem] lg:gap-4"
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } }}
            >
              {pageItems.map((item, i) => (
                <motion.div
                  key={item.title}
                  className={tileClass(i)}
                  variants={{
                    hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 14 },
                    show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(start + i)}
                    aria-label={`Buka foto ${item.title}`}
                    className="group relative block h-full w-full overflow-hidden rounded-2xl text-left shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <FadeImage src={item.src} alt={item.title} className="absolute inset-0" imgClassName="duration-700 group-hover:scale-[1.05]" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 p-4 lg:p-5">
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">{item.category}</span>
                      <span className={cn("mt-0.5 block font-semibold text-white", i % 6 === 0 ? "font-display text-xl lg:text-3xl" : "text-sm lg:text-base")}>{item.title}</span>
                      {i % 6 === 0 && <span className="mt-1.5 line-clamp-2 hidden max-w-md text-sm leading-relaxed text-white/75 md:block">{item.description}</span>}
                    </span>
                    <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true">
                      <Expand className="h-4 w-4" />
                    </span>
                  </button>
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>

          {filtered.length === 0 && (
            <p className="rounded-2xl border border-dashed py-16 text-center text-sm text-foreground/60">Belum ada foto pada kategori ini.</p>
          )}

          {totalPages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Halaman galeri">
              <Button variant="outline" className="h-10 gap-1 px-3" disabled={currentPage === 1} onClick={() => goTo(currentPage - 1)}>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Sebelumnya</span>
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => goTo(page)}
                  aria-current={page === currentPage ? "page" : undefined}
                  aria-label={`Halaman ${page}`}
                  className={cn(
                    "h-10 w-10 rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    page === currentPage ? "bg-primary text-primary-foreground shadow-md" : "text-foreground/70 hover:bg-muted",
                  )}
                >
                  {page}
                </button>
              ))}
              <Button variant="outline" className="h-10 gap-1 px-3" disabled={currentPage === totalPages} onClick={() => goTo(currentPage + 1)}>
                <span className="hidden sm:inline">Selanjutnya</span> <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </div>
      </section>

      <Lightbox items={filtered} index={lightboxIndex} onClose={() => setLightboxIndex(null)} onIndex={setLightboxIndex} />
    </div>
  );
}
