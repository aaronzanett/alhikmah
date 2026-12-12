import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Reveal } from "@/components/site/Reveal";
import { FadeImage, NewsCard, NewsMeta, PageIntro } from "@/components/site/SiteBlocks";
import { EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { usePublishedNews } from "@/data/schoolData";



const ITEMS_PER_PAGE = 6;
const newsCategories = ["Semua", "Pengumuman", "Prestasi", "Kegiatan", "Berita"];

export default function News() {
  const reduce = useReducedMotion();
  const [category, setCategory] = useState("Semua");
  const allNewsItems = usePublishedNews();
  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const listRef = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();
  const browsing = category === "Semua" && q === "";
  const featured = allNewsItems[0];
  const matches = allNewsItems.filter(
    (n) => (category === "Semua" || n.category === category) && (q === "" || `${n.title} ${n.excerpt}`.toLowerCase().includes(q)),
  );
  // While simply browsing, the lead story sits in the feature slot instead of the grid.
  const listed = browsing ? matches.slice(1) : matches;
  const totalPages = Math.max(1, Math.ceil(listed.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const pageItems = listed.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);
  const countFor = (c: string) => (c === "Semua" ? allNewsItems.length : allNewsItems.filter((n) => n.category === c).length);

  const goTo = (p: number) => {
    setCurrentPage(p);
    listRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  const reset = () => { setCategory("Semua"); setQuery(""); setCurrentPage(1); };

  return (
    <div className="bg-background">
      <PageIntro
        crumb="Berita"
        eyebrow="Berita & Pengumuman"
        title={<>Kabar terbaru dari <span className="text-primary">Al-Hikmah</span></>}
        description="Prestasi santri, pengumuman resmi, dan cerita kegiatan sehari-hari di pesantren — diperbarui oleh tim humas."
      >
        <div className="relative max-w-md">
          <label htmlFor="news-search" className="sr-only">Cari berita</label>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/50" aria-hidden="true" />
          <Input
            id="news-search"
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Cari judul atau isi berita…"
            className="h-12 rounded-full bg-card pl-11 pr-4 shadow-card"
          />
        </div>
      </PageIntro>

      {/* featured */}
      {browsing && featured && (
        <section className="pt-12 lg:pt-16" aria-label="Berita utama">
          <div className="mx-auto max-w-7xl px-4 lg:px-8">
            <Reveal>
              <Link
                to={`/news/${featured.id}`}
                className="group grid overflow-hidden rounded-3xl border bg-card shadow-card transition-shadow duration-300 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:grid-cols-12"
              >
                <FadeImage src={featured.image} alt="" eager className="aspect-[16/10] lg:col-span-7 lg:aspect-auto lg:min-h-[24rem]" imgClassName="group-hover:scale-[1.03]" />
                <div className="relative flex flex-col justify-center p-6 sm:p-8 lg:col-span-5 lg:p-10">
                  <p className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
                    <span className="h-px w-6 bg-accent" aria-hidden="true" /> Berita utama
                  </p>
                  <NewsMeta news={featured} />
                  <h2 className="mt-4 text-balance font-display text-2xl font-bold leading-snug text-foreground transition-colors group-hover:text-primary sm:text-3xl">
                    {featured.title}
                  </h2>
                  <p className="mt-3 leading-relaxed text-foreground/70">{featured.excerpt}</p>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                    Baca selengkapnya <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </Reveal>
          </div>
        </section>
      )}

      <section className="py-12 lg:py-16" aria-labelledby="news-list-title">
        <div ref={listRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="news-list-title" className="font-display text-2xl font-bold text-foreground">
                {browsing ? "Berita lainnya" : "Hasil pencarian"}
              </h2>
              <p className="mt-1 text-sm text-foreground/60" aria-live="polite">{listed.length} artikel{q && <> untuk “{query.trim()}”</>}</p>
            </div>
            <div role="group" aria-label="Filter kategori berita" className="flex flex-wrap gap-2">
              {newsCategories.map((c) => {
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => { setCategory(c); setCurrentPage(1); }}
                    className={cn(
                      "inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-primary bg-primary text-primary-foreground shadow-md" : "bg-card text-foreground/70 hover:border-primary/50 hover:text-foreground",
                    )}
                  >
                    {c}
                    <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", active ? "bg-white/20" : "bg-muted")}>{countFor(c)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {pageItems.length > 0 ? (
              <motion.ul
                key={`${category}-${q}-${page}`}
                className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
                initial="hidden"
                animate="show"
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } }}
              >
                {pageItems.map((news) => (
                  <motion.li
                    key={news.id}
                    variants={{
                      hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 14 },
                      show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
                    }}
                  >
                    <NewsCard news={news} />
                  </motion.li>
                ))}
              </motion.ul>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-2xl border border-dashed px-6 py-16 text-center"
              >
                <p className="font-display text-xl font-bold text-foreground">Belum ada berita yang cocok</p>
                <p className="mt-1 text-sm text-foreground/60">Coba kata kunci lain atau tampilkan semua kategori.</p>
                <Button variant="outline" className="mt-5 h-10" onClick={reset}>Tampilkan semua berita</Button>
              </motion.div>
            )}
          </AnimatePresence>

          {totalPages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Halaman berita">
              <Button variant="outline" className="h-10 gap-1 px-3" disabled={page === 1} onClick={() => goTo(page - 1)}>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Sebelumnya</span>
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => goTo(p)}
                  aria-current={p === page ? "page" : undefined}
                  aria-label={`Halaman ${p}`}
                  className={cn(
                    "h-10 w-10 rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    p === page ? "bg-primary text-primary-foreground shadow-md" : "text-foreground/70 hover:bg-muted",
                  )}
                >
                  {p}
                </button>
              ))}
              <Button variant="outline" className="h-10 gap-1 px-3" disabled={page === totalPages} onClick={() => goTo(page + 1)}>
                <span className="hidden sm:inline">Selanjutnya</span> <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </div>
      </section>
    </div>
  );
}
