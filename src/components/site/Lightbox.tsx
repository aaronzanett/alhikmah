import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { EASE_OUT } from "@/lib/motion";

export interface LightboxItem {
  src: string;
  title: string;
  category?: string;
  description?: string;
}

/**
 * Accessible photo viewer: focus moves to the close button, Esc closes, ←/→ browse,
 * the body stops scrolling, and photos crossfade instead of snapping.
 */
export function Lightbox({ items, index, onClose, onIndex }: {
  items: LightboxItem[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const reduce = useReducedMotion();
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = index !== null && items.length > 0;
  const count = items.length;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => closeRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open || index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onIndex((index + 1) % count);
      else if (e.key === "ArrowLeft") onIndex((index - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, index, count, onClose, onIndex]);

  const item = open && index !== null ? items[index] : null;

  return createPortal(
    <AnimatePresence>
      {item && index !== null && (
        <motion.div
          key="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Foto: ${item.title}`}
          className="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.25 }}
          onClick={onClose}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white/80 sm:px-6">
            <span className="text-sm tabular-nums" aria-live="polite">{index + 1} / {count}</span>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup galeri"
              className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20" onClick={(e) => e.stopPropagation()}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.img
                key={item.src + index}
                src={item.src}
                alt={item.title}
                className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
                initial={reduce ? false : { opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.2 } }}
                transition={{ duration: 0.45, ease: EASE_OUT }}
              />
            </AnimatePresence>
            {count > 1 && (
              <>
                <NavButton side="left" onClick={() => onIndex((index - 1 + count) % count)} />
                <NavButton side="right" onClick={() => onIndex((index + 1) % count)} />
              </>
            )}
          </div>

          <div className="mx-auto w-full max-w-3xl px-6 pb-6 pt-4 text-center" onClick={(e) => e.stopPropagation()}>
            {item.category && <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">{item.category}</p>}
            <p className="mt-1 font-display text-xl font-bold text-white">{item.title}</p>
            {item.description && <p className="mt-1 text-sm leading-relaxed text-white/70">{item.description}</p>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function NavButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Foto sebelumnya" : "Foto berikutnya"}
      className={`absolute top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white/85 backdrop-blur transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${side === "left" ? "left-2 sm:left-5" : "right-2 sm:right-5"}`}
    >
      <Icon className="h-6 w-6" aria-hidden="true" />
    </button>
  );
}
