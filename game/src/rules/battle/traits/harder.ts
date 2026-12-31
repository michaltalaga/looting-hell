import type { StrikeOdds } from "../../../domain/battle/ports/tacticalRules";

/** A blow whose hits take so many times the wounds; always at least one. */
export function harder(odds: StrikeOdds, times: number): StrikeOdds {
  const damage = (wounds: number) => Math.max(1, Math.round(wounds * times));
  return { ...odds, damage: { least: damage(odds.damage.least), most: damage(odds.damage.most) } };
}
