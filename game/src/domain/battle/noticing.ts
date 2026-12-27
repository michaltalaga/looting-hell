import type { BattleFighter, BattleFighterId } from "./battleState";
import { isStanding } from "./battleState";
import type { Point } from "./point";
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
    // Whoever steals up on somebody of theirs isn't heard.
    const isStealingUp = ({ id }: BattleFighter) => group.includes(state.hunts[id] ?? "");
    for (const intruder of standing) {
      if (intruder.sideId === watcher.sideId) continue;
      const notice = tactics.notices(watcher, space.cellAt(intruder.at) ?? intruder.at, space);
      if (notice === null || (notice === "heard" && isStealingUp(intruder))) continue;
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

/** The ground that somebody who doesn't know of the others yet keeps watch over: whoever steps on it is noticed. */
export interface WatchedGround {
  /** The cells they see. */
  readonly seen: readonly Point[];
  /** The cells behind them, close enough to be heard on, unless one steals up on them to attack. */
  readonly heard: readonly Point[];
}

/** The ground these keep watch over together; a cell that one sees and another only hears is seen. */
export function watchedGround(watchers: readonly BattleFighter[], { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">): WatchedGround {
  const seen: Point[] = [];
  const heard: Point[] = [];
  if (watchers.length === 0) return { seen, heard };
  for (const cell of space.cells) {
    const notices = watchers.map((watcher) => tactics.notices(watcher, cell, space));
    if (notices.includes("seen")) seen.push(cell);
    else if (notices.includes("heard")) heard.push(cell);
  }
  return { seen, heard };
}

function metresBetween(one: BattleFighter, other: BattleFighter): number {
  return Math.hypot(one.at.x - other.at.x, one.at.z - other.at.z);
}
