import type { BattleFighter, BattleFighterId } from "./battleState";
import { isStanding } from "./battleState";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import type { FightCause } from "./tacticalEvents";
import type { TacticalState } from "./tacticalState";

/** Who of those who keep watch has just noticed somebody, and whom; the nearest two, where there are several, and null while nobody has. */
export function noticed(state: TacticalState, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): FightCause | null {
  if (state.unaware.length === 0) return null;
  const standing = state.battle.fighters.filter(isStanding);
  let nearest: { readonly cause: FightCause; readonly metres: number } | null = null;
  for (const watcher of standing.filter(({ id }) => state.unaware.includes(id))) {
    const group = watchOf(state, watcher.id);
    const isStealingUp = ({ id }: BattleFighter) => group.includes(state.hunts[id] ?? "");
    for (const intruder of standing) {
      if (intruder.sideId === watcher.sideId || !tactics.notices(watcher, intruder, space, isStealingUp(intruder))) continue;
      const metres = metresBetween(watcher, intruder);
      if (!nearest || metres < nearest.metres) nearest = { cause: { type: "noticed", by: watcher.id, whom: intruder.id }, metres };
    }
  }
  return nearest?.cause ?? null;
}

/** All who know once this one does: the group they keep watch with. */
export function watchOf({ watches }: Pick<TacticalState, "watches">, id: BattleFighterId): readonly BattleFighterId[] {
  return watches.find((watch) => watch.includes(id)) ?? [id];
}

function metresBetween(one: BattleFighter, other: BattleFighter): number {
  return Math.hypot(one.at.x - other.at.x, one.at.z - other.at.z);
}
