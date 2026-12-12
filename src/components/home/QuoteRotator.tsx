import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { activeHeroQuotes, heroQuoteSettingsStore, heroQuoteStore, type HeroQuote, type HeroQuoteSettings } from "@/data/heroData";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const EASE_SOFT = [0.4, 0, 0.2, 1] as const;

/** Total time the word cascade may take, so long hadith don't crawl and short mahfudzat don't snap. */
const ENTER_SPREAD_S = 1.1;

interface WordCustom {
  i: number;
  step: number;
}

/*
 * Each word rises from behind its own mask. The masks are padded (so Arabic harakat aren't clipped),
 * so words must travel well past 100% of their height AND fade, otherwise a sliver of every word
 * peeks out at the start/end — that sliver popping away on unmount was the "glitch".
 * Words deliberately have no "exit" variant: the outgoing quote leaves as one soft block (below).
 */
const wordVariants: Variants = {
  hidden: { y: "140%", opacity: 0 },
  show: ({ i, step }: WordCustom) => ({
    y: "0%",
    opacity: 1,
    transition: {
      y: { duration: 0.8, ease: EASE_OUT, delay: i * step },
      opacity: { duration: 0.5, ease: EASE_SOFT, delay: i * step },
    },
  }),
};

/** Outgoing quote: one calm fade + slight lift + soft blur, so nothing snaps at the end. */
const blockVariants: Variants = {
  hidden: { opacity: 1, y: 0, filter: "blur(0px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: -10, filter: "blur(4px)", transition: { duration: 0.6, ease: EASE_SOFT } },
};

/** Splits a line into words that each rise from behind their own mask, in reading order. */
function Words({ text, start, step, arabic }: { text: string; start: number; step: number; arabic?: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((w, k) => (
        <span key={k} className={cn("inline-block overflow-hidden align-bottom", arabic ? "-my-[0.4em] py-[0.4em]" : "-my-[0.12em] py-[0.12em]")}>
          <motion.span className="inline-block will-change-transform" custom={{ i: start + k, step } satisfies WordCustom} variants={wordVariants}>
            {w}
          </motion.span>
          {k < words.length - 1 && " "}
        </span>
      ))}
    </>
  );
}

function countWords(q: HeroQuote, showArabic: boolean) {
  const n = (t?: string) => (t ? t.split(/\s+/).filter(Boolean).length : 0);
  return (showArabic ? n(q.arabic) : 0) + n(q.latin) + n(q.translation) + n(q.source);
}

/** Static rendering of a quote (used invisibly to reserve height, and for reduced motion). */
function QuoteBody({ q, showArabic, animated }: { q: HeroQuote; showArabic: boolean; animated: boolean }) {
  const total = Math.max(1, countWords(q, showArabic));
  const step = Math.min(0.07, ENTER_SPREAD_S / total);
  let cursor = 0;
  const line = (text: string, arabic = false) => {
    if (!animated) return text;
    const start = cursor;
    cursor += text.split(/\s+/).filter(Boolean).length;
    return <Words text={text} start={start} step={step} arabic={arabic} />;
  };

  return (
    <>
      {showArabic && q.arabic && (
        <p lang="ar" dir="rtl" className="text-left font-arabic text-[1.6rem] leading-[1.7] text-accent sm:text-[1.9rem]">
          {line(q.arabic, true)}
        </p>
      )}
      <p className={cn("max-w-xl text-sm leading-relaxed text-primary-foreground/85 sm:text-base", showArabic && q.arabic && "mt-1")}>
        {q.latin && <span className="italic">{line(q.latin)}{animated ? " " : " — "}</span>}
        {line(`“${q.translation}”`)}
      </p>
      <footer className="mt-2 flex items-center gap-2.5 text-xs font-medium tracking-wide text-accent/90">
        <span className="h-px w-6 bg-accent/60" aria-hidden="true" />
        <cite className="not-italic">{line(q.source)}</cite>
      </footer>
    </>
  );
}

/**
 * Rotating inspirational quote. Height is reserved for the longest quote (invisible stacked copies),
 * so the headline below never jumps. Rotation pauses while hovered or focused.
 */
export function QuoteRotator({ className, quotesOverride, settingsOverride }: {
  className?: string;
  /** Admin preview can pass unsaved values. */
  quotesOverride?: HeroQuote[];
  settingsOverride?: HeroQuoteSettings;
}) {
  const reduceMotion = useReducedMotion();
  const storedQuotes = useStore(heroQuoteStore);
  const storedSettings = useStore(heroQuoteSettingsStore);
  const settings = settingsOverride ?? storedSettings;
  const quotes = useMemo(() => activeHeroQuotes(quotesOverride ?? storedQuotes), [quotesOverride, storedQuotes]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = quotes.length;
  const current = count ? quotes[index % count] : undefined;
  const intervalMs = Math.min(60, Math.max(5, Number(settings.intervalSec) || 10)) * 1000;

  useEffect(() => {
    if (paused || count < 2) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => window.clearTimeout(t);
  }, [index, paused, count, intervalMs]);

  if (!settings.enabled || !current) return null;

  return (
    <figure
      className={cn("grid", className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-roledescription="kutipan bergilir"
      aria-label="Kutipan inspiratif"
    >
      {/* reserve the height of the tallest quote so nothing below shifts */}
      {quotes.map((q) => (
        <div key={`sizer-${q.id}`} className="invisible [grid-area:1/1]" aria-hidden="true">
          <QuoteBody q={q} showArabic={settings.showArabic} animated={false} />
        </div>
      ))}

      <div className="[grid-area:1/1] self-start">
        {reduceMotion ? (
          <blockquote key={current.id}>
            <QuoteBody q={current} showArabic={settings.showArabic} animated={false} />
          </blockquote>
        ) : (
          <AnimatePresence mode="wait">
            <motion.blockquote key={current.id} variants={blockVariants} initial="hidden" animate="show" exit="exit" className="will-change-[opacity,transform,filter]">
              <QuoteBody q={current} showArabic={settings.showArabic} animated />
            </motion.blockquote>
          </AnimatePresence>
        )}
      </div>
    </figure>
  );
}
