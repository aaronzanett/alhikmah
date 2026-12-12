import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, ChevronRight, Menu, XIcon } from "lucide-react";
import { LogoBrand } from "@/components/LogoBrand";

type NavLink =
  /** A section of the home page (scroll-spied there). `match` lists other pages that also light it up. */
  | { label: string; type: "section"; id: string; match?: string[] }
  /** Another page: shown with ↗ because it leaves the home page. */
  | { label: string; type: "route"; href: string };

const navLinks: NavLink[] = [
  { label: "Beranda", type: "section", id: "home" },
  { label: "Tentang", type: "section", id: "about" },
  { label: "Program", type: "section", id: "programs" },
  { label: "Galeri", type: "section", id: "gallery", match: ["/gallery"] },
  { label: "Berita", type: "section", id: "news", match: ["/news"] },
  { label: "Pendaftaran", type: "route", href: "/registration" },
  { label: "Tutorial", type: "route", href: "/tutorial" },
  { label: "Kontak", type: "section", id: "contact" },
];
const SECTION_IDS = navLinks.flatMap((l) => (l.type === "section" ? [l.id] : []));
const keyOf = (l: NavLink) => (l.type === "section" ? `#${l.id}` : l.href);
const hrefOf = (l: NavLink) => (l.type === "route" ? l.href : l.id === "home" ? "/" : `/#${l.id}`);
const underPath = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/**
 * Which home section is being read: the last one whose top has passed a line a third of the way down the screen
 * (below the 4rem navbar). At the very bottom it is the last section, even if that one is too short to reach the line.
 */
/**
 * While a nav click is gliding the page to a section, the highlight stays on that target instead of stepping through
 * every section passed on the way. Released when scrolling stops.
 */
let scrollTarget: string | null = null;
let releaseTimer = 0;
function holdActive(id: string) {
  scrollTarget = id;
  window.clearTimeout(releaseTimer);
  releaseTimer = window.setTimeout(() => (scrollTarget = null), 1200);
}

function useActiveSection(enabled: boolean) {
  const [active, setActive] = useState<string>("home");
  // Layout effect: on arriving at the home page the highlight must start from the right place before the first paint,
  // not from the section remembered from the last visit.
  useLayoutEffect(() => {
    if (!enabled) return;
    // Arriving at "/#news": slide straight to Berita while the page loads and glides there.
    const hash = window.location.hash.slice(1);
    if (SECTION_IDS.includes(hash)) holdActive(hash);
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (scrollTarget) {
        setActive(scrollTarget);
        // Keep holding while the glide is still moving; release shortly after the last scroll event.
        window.clearTimeout(releaseTimer);
        releaseTimer = window.setTimeout(() => {
          scrollTarget = null;
          schedule();
        }, 150);
        return;
      }
      const line = 64 + window.innerHeight * 0.3;
      let current = SECTION_IDS[0];
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2 && window.scrollY > 0) current = SECTION_IDS[SECTION_IDS.length - 1];
      setActive(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    // Sections fill in as their data loads, so re-measure when the page grows or shrinks too.
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [enabled]);
  return active;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Panel grows from 0 → auto height while clipped, so nothing renders outside it mid-transition.
 * The links fade in *while* it opens (not after), finishing together with the panel (~0.4s).
 */
const PANEL_OPEN_S = 0.4;
const panelVariants: Variants = {
  closed: { height: 0, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } },
  open: { height: "auto", transition: { duration: PANEL_OPEN_S, ease: EASE, delayChildren: 0.05, staggerChildren: 0.025 } },
};
const itemVariants: Variants = {
  closed: { opacity: 0, y: -4, transition: { duration: 0.1 } },
  open: { opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } },
};

export default function PublicNavbar() {
  const [mobileNav, setMobileNav] = useState(false);
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const isHome = location.pathname === "/";
  const activeSection = useActiveSection(isHome);

  // Close on route change, Escape, and when resizing up to the desktop layout.
  useEffect(() => setMobileNav(false), [location.pathname]);
  useEffect(() => {
    if (!mobileNav) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileNav(false);
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setMobileNav(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [mobileNav]);

  const isActive = useCallback(
    (link: NavLink) => {
      if (link.type === "route") return underPath(location.pathname, link.href);
      if (isHome) return activeSection === link.id;
      return (link.match ?? []).some((base) => underPath(location.pathname, base));
    },
    [location.pathname, isHome, activeSection],
  );

  /** On the home page, glide to the section and keep the address in step; elsewhere the Link opens "/#id". */
  const onSectionClick = (e: MouseEvent, link: NavLink) => {
    setMobileNav(false);
    if (link.type !== "section" || !isHome || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const behavior: ScrollBehavior = reduceMotion ? "auto" : "smooth";
    if (!reduceMotion) {
      holdActive(link.id);
      // Move the highlight now, not when the first scroll frame arrives.
      window.dispatchEvent(new Event("scroll"));
    }
    const go = () => {
      if (link.id === "home") window.scrollTo({ top: 0, behavior });
      else document.getElementById(link.id)?.scrollIntoView({ behavior, block: "start" });
    };
    // Closing the mobile panel starts its exit animation on the next frames, which cancels a smooth scroll begun
    // now; start the scroll just after it instead.
    if (mobileNav) window.setTimeout(go, 60);
    else go();
    window.history.replaceState(window.history.state, "", hrefOf(link));
  };

  // One highlight that slides along the row from the current link to the next. It is positioned inside the row
  // (offsetLeft/offsetWidth), so page scrolling under the sticky bar can never move it up or down.
  const rowRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef(new Map<string, HTMLAnchorElement>());
  const activeKey = navLinks.find((l) => isActive(l));
  const activeId = activeKey ? keyOf(activeKey) : null;
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const place = () => {
      const el = activeId ? linkRefs.current.get(activeId) : undefined;
      if (el && el.offsetWidth) setPill({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
      else setPill((p) => (p ? { ...p, w: 0 } : p));
    };
    place();
    // Fonts, the xl breakpoint and window size all change link widths.
    const ro = new ResizeObserver(place);
    ro.observe(row);
    return () => ro.disconnect();
  }, [activeId]);

  const mobileItemClass = (active: boolean) =>
    cn(
      "flex min-h-12 w-full items-center justify-between rounded-xl px-4 text-left text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active ? "bg-primary/10 text-primary" : "text-foreground/80 hover:bg-muted hover:text-foreground active:bg-muted",
    );

  return (
    <nav aria-label="Navigasi utama" className="sticky top-0 z-50 border-b bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 lg:px-6 xl:px-8">
        <Link
          to="/"
          onClick={(e) => onSectionClick(e, navLinks[0])}
          className="flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Beranda"
        >
          <LogoBrand size="md" />
        </Link>
        <div ref={rowRef} className="relative hidden min-w-0 lg:block">
        {pill && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 rounded-full bg-primary/10"
            initial={false}
            animate={{ x: pill.x, y: pill.y, width: pill.w, height: pill.h, opacity: pill.w ? 1 : 0 }}
            transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 34, opacity: { duration: 0.15 } }}
          />
        )}
        <ul className="relative flex items-center text-sm font-medium xl:gap-1">
          {navLinks.map((link) => {
            const active = isActive(link);
            return (
              <li key={keyOf(link)}>
                <Link
                  ref={(el) => {
                    if (el) linkRefs.current.set(keyOf(link), el);
                    else linkRefs.current.delete(keyOf(link));
                  }}
                  to={hrefOf(link)}
                  onClick={(e) => onSectionClick(e, link)}
                  aria-current={active ? (link.type === "route" || !isHome ? "page" : "location") : undefined}
                  className={cn(
                    "relative inline-flex h-9 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:px-3.5",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {link.label}
                  {link.type === "route" && <ArrowUpRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />}
                </Link>
              </li>
            );
          })}
        </ul>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link to="/login" className="hidden sm:inline-flex">
            <Button size="sm" className="gap-1.5">
              Portal Masuk <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <button
            type="button"
            onClick={() => setMobileNav((v) => !v)}
            aria-expanded={mobileNav}
            aria-controls="mobile-nav"
            aria-label={mobileNav ? "Tutup menu" : "Buka menu"}
            className="relative flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Menu className={cn("absolute h-5 w-5 transition-all duration-300", mobileNav ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100")} />
            <XIcon className={cn("absolute h-5 w-5 transition-all duration-300", mobileNav ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0")} />
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {mobileNav && (
          <>
            {/* dim the page behind the menu; tap to close */}
            <motion.button
              key="backdrop"
              type="button"
              aria-label="Tutup menu"
              tabIndex={-1}
              className="fixed inset-x-0 bottom-0 top-16 -z-10 bg-black/25 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.25 }}
              onClick={() => setMobileNav(false)}
            />
            <motion.div
              key="panel"
              id="mobile-nav"
              className="absolute inset-x-0 top-full overflow-hidden border-b bg-background shadow-lg lg:hidden"
              variants={panelVariants}
              initial="closed"
              animate="open"
              exit="closed"
              transition={reduceMotion ? { duration: 0 } : undefined}
            >
              <div className="mx-auto max-h-[calc(100dvh-4rem)] max-w-7xl overflow-y-auto px-4 pb-5 pt-3">
                <ul className="grid gap-1 sm:grid-cols-2 sm:gap-x-3">
                  {navLinks.map((link) => {
                    const active = isActive(link);
                    return (
                      <motion.li key={keyOf(link)} variants={itemVariants}>
                        <Link
                          to={hrefOf(link)}
                          onClick={(e) => onSectionClick(e, link)}
                          aria-current={active ? (link.type === "route" || !isHome ? "page" : "location") : undefined}
                          className={mobileItemClass(active)}
                        >
                          {link.label}
                          {link.type === "route" ? (
                            <ArrowUpRight className="h-4 w-4 opacity-60" aria-hidden="true" />
                          ) : (
                            <span className={cn("h-1.5 w-1.5 rounded-full bg-primary transition-opacity", active ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                          )}
                        </Link>
                      </motion.li>
                    );
                  })}
                </ul>
                <motion.div variants={itemVariants} className="mt-4 border-t pt-4">
                  <Button asChild size="lg" className="h-12 w-full gap-1.5 text-base">
                    <Link to="/login" onClick={() => setMobileNav(false)}>
                      Portal Masuk <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </motion.div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </nav>
  );
}
