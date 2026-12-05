import type { Feeling } from "./constants";

/**
 * A day's feelings as [lowest, highest], or null when none were set.
 * Never averaged, so a hard moment in a good day stays visible.
 */
export function dayFeelingRange(
  moods: readonly (Feeling | null)[],
): readonly [Feeling, Feeling] | null {
  const set = moods.filter((m): m is Feeling => m !== null);
  if (set.length === 0) return null;
  return [Math.min(...set) as Feeling, Math.max(...set) as Feeling];
}
