/** Says how much experience the level ends at that somebody with so much is at: null for the last one. */
export interface LevelSpans {
  levelSpan(experience: number): { readonly ends: number | null };
}

/** The experience that each level begins at, the first at none. */
export function levelStarts(rule: LevelSpans): readonly number[] {
  const starts = [0];
  for (let next = rule.levelSpan(0).ends; next !== null; next = rule.levelSpan(next).ends) starts.push(next);
  return starts;
}
