/**
 * Jenjang pendidikan (education tiers) and grade levels, e.g. MTs: VII → VIII → IX, then MA: X → XI → XII.
 * Classes pick their level from these lists, and year-end promotion moves each santri one level up:
 * within a tier, or at the top of a tier either to the first level of the next tier or out as alumni.
 */

export interface EducationTier {
  id: string;
  name: string;
  /** Levels in order, as they appear in class names ("VII" in "VII-A"). */
  levels: string[];
  /** What happens after the last level: "alumni" (graduates) or the id of the tier they continue into. */
  after: string;
  order: number;
}

export const DEFAULT_TIERS: EducationTier[] = [
  { id: "mts", name: "MTs / SMP", levels: ["VII", "VIII", "IX"], after: "alumni", order: 1 },
  { id: "ma", name: "MA / SMA", levels: ["X", "XI", "XII"], after: "alumni", order: 2 },
];

/** "VII-A" → { level: "VII", suffix: "-A" }. The level is the part before the first space or dash. */
export function splitClassName(cls: string) {
  const m = /^([^\s-]+)(.*)$/.exec(cls.trim());
  return { level: m?.[1] ?? cls, suffix: m?.[2] ?? "" };
}

export function tierOfLevel(tiers: EducationTier[], level: string) {
  return tiers.find((t) => t.levels.includes(level));
}

export function tierOfClass(tiers: EducationTier[], cls: string) {
  return tierOfLevel(tiers, splitClassName(cls).level);
}

/**
 * The class a santri moves to at year end. `null` = graduates (alumni). `undefined` = the class's level is not in
 * any tier, so the page asks the admin to decide.
 */
export function nextClassName(tiers: EducationTier[], cls: string): string | null | undefined {
  const { level, suffix } = splitClassName(cls);
  const tier = tierOfLevel(tiers, level);
  if (!tier) return undefined;
  const i = tier.levels.indexOf(level);
  if (i < tier.levels.length - 1) return tier.levels[i + 1] + suffix;
  if (tier.after === "alumni") return null;
  const next = tiers.find((t) => t.id === tier.after);
  return next?.levels[0] ? next.levels[0] + suffix : null;
}

/** All levels in tier order, for level pickers. */
export function allLevels(tiers: EducationTier[]) {
  return [...tiers].sort((a, b) => a.order - b.order).flatMap((t) => t.levels.map((level) => ({ level, tier: t.name })));
}
