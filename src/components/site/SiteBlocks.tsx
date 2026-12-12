import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calendar, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { KhatamPattern } from "@/components/home/ornaments";
import { Reveal, RevealGroup, RevealItem } from "@/components/site/Reveal";

/** Gold rule + small caps label, shared by every section on the public site. */
export function Eyebrow({ children, className, center }: { children: React.ReactNode; className?: string; center?: boolean }) {
  return (
    <p className={cn("flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary", center && "justify-center", className)}>
      <span className="h-px w-8 bg-accent" aria-hidden="true" />
      {children}
      {center && <span className="h-px w-8 bg-accent" aria-hidden="true" />}
    </p>
  );
}

export function SectionHeading({ eyebrow, title, description, align = "center", action, className, id }: {
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "center" | "left";
  action?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const center = align === "center";
  return (
    <Reveal className={cn("mb-12 lg:mb-14", center ? "mx-auto max-w-2xl text-center" : "flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className={cn(!center && "max-w-2xl")}>
        <Eyebrow center={center}>{eyebrow}</Eyebrow>
        <h2 id={id} className="mt-4 text-balance font-display text-3xl font-bold leading-[1.15] text-foreground md:text-4xl lg:text-[2.75rem]">
          {title}
        </h2>
        {description && <p className="mt-4 text-pretty leading-relaxed text-foreground/70">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </Reveal>
  );
}

/** Image that reserves its box, shows a soft placeholder, and fades in once decoded (no pop-in). */
export function FadeImage({ src, alt, className, imgClassName, eager, sizes }: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  sizes?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      <img
        src={src}
        alt={alt}
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true);
        }}
        className={cn(
          "h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out",
          loaded ? "opacity-100" : "opacity-0",
          imgClassName,
        )}
      />
    </div>
  );
}

/** Light editorial header for content pages (gallery, news). Animates on mount. */
export function PageIntro({ crumb, eyebrow, title, description, children }: {
  crumb: string;
  eyebrow: string;
  title: React.ReactNode;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden border-b bg-background">
      <KhatamPattern className="absolute inset-0 -z-10 h-full w-full text-primary/[0.07]" fadeAt="85% 20%" />
      <div className="absolute -right-32 -top-32 -z-10 h-96 w-96 rounded-full bg-primary/[0.06] blur-3xl" aria-hidden="true" />
      <RevealGroup animateOnMount className="mx-auto max-w-7xl px-4 pb-12 pt-10 lg:px-8 lg:pb-16 lg:pt-14">
        <RevealItem>
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-foreground/60">
            <Link to="/" className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Beranda</Link>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span aria-current="page" className="text-foreground/80">{crumb}</span>
          </nav>
        </RevealItem>
        <RevealItem className="mt-8">
          <Eyebrow>{eyebrow}</Eyebrow>
        </RevealItem>
        <RevealItem>
          <h1 className="mt-4 max-w-3xl text-balance font-display text-4xl font-bold leading-[1.08] text-foreground sm:text-5xl lg:text-[3.6rem]">{title}</h1>
        </RevealItem>
        <RevealItem>
          <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-foreground/70 sm:text-lg">{description}</p>
        </RevealItem>
        {children && <RevealItem className="mt-8">{children}</RevealItem>}
      </RevealGroup>
    </section>
  );
}

export interface NewsLike {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  category: string;
  image: string;
  readTime?: string;
}

/** Category pill colours tuned per news type (all ≥4.5:1 on their tint). */
const newsCategoryClass: Record<string, string> = {
  Prestasi: "bg-accent/20 text-[hsl(38_70%_28%)] dark:text-accent",
  Pengumuman: "bg-primary/10 text-primary",
  Kegiatan: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  Berita: "bg-muted text-foreground/80",
};

export function NewsMeta({ news, light }: { news: NewsLike; light?: boolean }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", light ? "text-white/80" : "text-foreground/60")}>
      <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", light ? "bg-white/15 text-white backdrop-blur-sm" : newsCategoryClass[news.category] ?? "bg-muted text-foreground/80")}>
        {news.category}
      </span>
      <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" aria-hidden="true" /><time>{news.date}</time></span>
      {news.readTime && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{news.readTime}</span>}
    </div>
  );
}

/** Standard news card (homepage + /news). The whole card is one link. */
export function NewsCard({ news, compact }: { news: NewsLike; compact?: boolean }) {
  return (
    <Link
      to={`/news/${news.id}`}
      className={cn(
        "group flex h-full overflow-hidden rounded-2xl border bg-card shadow-card transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        compact ? "flex-row" : "flex-col",
      )}
    >
      <FadeImage
        src={news.image}
        alt=""
        className={cn(compact ? "w-32 shrink-0 sm:w-40" : "aspect-[16/10]")}
        imgClassName="group-hover:scale-[1.04]"
      />
      <div className={cn("flex flex-1 flex-col", compact ? "p-4" : "p-5 lg:p-6")}>
        <NewsMeta news={{ ...news, readTime: compact ? undefined : news.readTime }} />
        <h3 className={cn("mt-3 font-display font-bold leading-snug text-foreground transition-colors group-hover:text-primary", compact ? "line-clamp-2 text-lg" : "text-xl")}>
          {news.title}
        </h3>
        {!compact && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground/70">{news.excerpt}</p>}
        {!compact && (
          <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary">
            Baca selengkapnya <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        )}
      </div>
    </Link>
  );
}
