import { useId } from "react";
import { cn } from "@/lib/utils";

/** Pointed (mihrab) arch in objectBoundingBox units — shared by photo masks and gold outlines. */
export const ARCH_PATH = "M0,1 L0,0.42 C0,0.2 0.22,0.06 0.5,0 C0.78,0.06 1,0.2 1,0.42 L1,1 Z";

/** 8-point star (khatam) lattice — the motif of mosque doors and tiles, drawn crisp at any size. */
export function KhatamPattern({ className, fadeAt = "72% 40%" }: { className?: string; fadeAt?: string }) {
  const id = useId().replace(/:/g, "");
  const [cx, cy] = fadeAt.split(" ");
  return (
    <svg className={className} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={`khatam-${id}`} width="72" height="72" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="21" y="21" width="30" height="30" />
            <rect x="21" y="21" width="30" height="30" transform="rotate(45 36 36)" />
            <circle cx="36" cy="36" r="5" />
            <path d="M0 36h15M57 36h15M36 0v15M36 57v15" />
          </g>
        </pattern>
        <radialGradient id={`fade-${id}`} cx={cx} cy={cy} r="75%">
          <stop offset="0" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={`mask-${id}`}>
          <rect width="100%" height="100%" fill={`url(#fade-${id})`} />
        </mask>
      </defs>
      <rect width="100%" height="100%" fill={`url(#khatam-${id})`} mask={`url(#mask-${id})`} />
    </svg>
  );
}

/** A photo (or any content) clipped to the mihrab arch, with an offset gold outline. */
export function ArchFrame({ children, className, outlineClassName, offset = "md" }: {
  children: React.ReactNode;
  className?: string;
  outlineClassName?: string;
  offset?: "sm" | "md";
}) {
  const clipId = `arch-${useId().replace(/:/g, "")}`;
  return (
    <div className={cn("relative", className)}>
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          <path d={ARCH_PATH} />
        </clipPath>
      </svg>
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        className={cn(
          "absolute inset-0",
          offset === "md" ? "translate-x-3 -translate-y-3 sm:translate-x-4 sm:-translate-y-4" : "translate-x-2 -translate-y-2",
          outlineClassName ?? "text-accent/70",
        )}
        aria-hidden="true"
        focusable="false"
      >
        <path d={ARCH_PATH} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute inset-0" style={{ clipPath: `url(#${clipId})` }}>
        {children}
      </div>
    </div>
  );
}

/** Circular seal with text set on its rim and a khatam star at the centre. */
export function Seal({ text, className }: { text: string; className?: string }) {
  const id = `seal-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false">
      <defs>
        <path id={id} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
      </defs>
      <circle cx="60" cy="60" r="58" fill="currentColor" className="text-card" />
      <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" strokeWidth="0.75" className="text-accent" />
      <circle cx="60" cy="60" r="33" fill="none" stroke="currentColor" strokeWidth="0.75" className="text-accent" />
      <text className="fill-primary" style={{ fontSize: 9.5, letterSpacing: "0.22em", fontWeight: 600 }}>
        <textPath href={`#${id}`} startOffset="0">{text}</textPath>
      </text>
      <g transform="translate(60 60)" className="text-primary" fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="-12" y="-12" width="24" height="24" />
        <rect x="-12" y="-12" width="24" height="24" transform="rotate(45)" />
        <circle r="4" fill="currentColor" className="text-accent" stroke="none" />
      </g>
    </svg>
  );
}
