import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * `fetchpriority` for <img>. React 18 doesn't know the camelCase `fetchPriority` prop (it warns and drops it),
 * so the lowercase HTML attribute is passed through as-is: `<img {...fetchPriority("high")} />`.
 */
export function fetchPriority(priority: "high" | "low" | "auto") {
  return { fetchpriority: priority } as Record<string, string>;
}
