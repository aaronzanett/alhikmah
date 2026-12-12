import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

import { EASE_OUT } from "@/lib/motion";

/** Small vertical offset everywhere, so sections arrive calmly and consistently. */
const OFFSET = 16;

type Tag = "div" | "section" | "article" | "li" | "ul" | "header" | "figure" | "ol";

/** Fades + lifts its children into place once, when ~20% of it scrolls into view. */
export function Reveal({ children, className, delay = 0, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: Tag }) {
  const reduce = useReducedMotion();
  const M = motion[as];
  if (reduce) return <M className={className}>{children}</M>;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: OFFSET }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.65, ease: EASE_OUT, delay }}
    >
      {children}
    </M>
  );
}

const groupVariants: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } };
const itemVariants: Variants = {
  hidden: { opacity: 0, y: OFFSET },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT } },
};

/** Staggers its RevealItem children. Use `animateOnMount` for above-the-fold content (no scroll needed). */
export function RevealGroup({ children, className, as = "div", animateOnMount = false }: {
  children: React.ReactNode;
  className?: string;
  as?: Tag;
  animateOnMount?: boolean;
}) {
  const reduce = useReducedMotion();
  const M = motion[as];
  if (reduce) return <M className={className}>{children}</M>;
  return (
    <M
      className={className}
      variants={groupVariants}
      initial="hidden"
      {...(animateOnMount ? { animate: "show" } : { whileInView: "show", viewport: { once: true, amount: 0.15 } })}
    >
      {children}
    </M>
  );
}

export function RevealItem({ children, className, as = "div" }: { children: React.ReactNode; className?: string; as?: Tag }) {
  const M = motion[as];
  return (
    <M className={cn(className)} variants={itemVariants}>
      {children}
    </M>
  );
}
