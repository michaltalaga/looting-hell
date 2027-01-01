import type { BattleFighter, BattleFighterId } from "./battleState";
import { facingTo, isStanding } from "./battleState";
import { isComingOut, isJustOut } from "./comingOut";
import { goesByPermit, letsBy } from "./permit";
import type { Point } from "./point";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import { metresBetween } from "./point";
import type { FightCause } from "./tacticalEvents";
import type { TacticalState } from "./tacticalState";
import { noticedShare } from "./traits";

/** Who of those who keep watch has just noticed somebody, and whom; the nearest two, where there are several, and null while nobody has. */
export function noticed(state: TacticalState, knowledge: Pick<TacticalKnowledge, "space" | "tactics" | "traits">): FightCause | null {
  const { space, tactics } = knowledge;
  if (state.unaware.length === 0) return null;
  const standing = state.battle.fighters.filter(isStanding);
  // Whoever goes by a permit minds no fight, and nobody at all once they have seen it.
  const minds = (id: BattleFighterId) => state.unaware.includes(id) && !(state.phase === "fighting" ? goesByPermit : letsBy)(state, id);
  let nearest: { readonly cause: FightCause; readonly metres: number } | null = null;
  for (const watcher of standing.filter((fighter) => minds(fighter.id) && !isComingOut(state.battle, fighter))) {
    const group = watchOf(state, watcher.id);
    // Whoever steals up on somebody of theirs isn't heard.
    const isStealingUp = ({ id }: BattleFighter) => group.includes(state.hunts[id] ?? "");
    for (const intruder of standing) {
      if (intruder.sideId === watcher.sideId) continue;
      const looking = isJustOut(state.battle, watcher) ? { ...watcher, facing: facingTo(watcher.at, intruder.at) } : watcher;
      const notice = tactics.notices(looking, space.cellAt(intruder.at) ?? intruder.at, space, noticedShare(intruder, knowledge));
      if (notice === null || (notice === "heard" && isStealingUp(intruder))) continue;
      const metres = metresBetween(watcher.at, intruder.at);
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

/** The ground that this one keeps watch over; `share`: against whoever is noticed only up to this share of the usual distance. */
export function groundWatchedBy(watcher: BattleFighter, { space, tactics }: Pick<TacticalKnowledge, "space" | "tactics">, share = 1): WatchedGround {
  const seen: Point[] = [];
  const heard: Point[] = [];
  for (const cell of space.within(watcher.at, tactics.noticesWithin * share)) {
    const notice = tactics.notices(watcher, cell, space, share);
    if (notice) (notice === "seen" ? seen : heard).push(cell);
  }
  return { seen, heard };
}

/** The ground that several keep watch over together; a cell that one sees and another only hears is seen. */
export function watchedTogether(grounds: readonly WatchedGround[]): WatchedGround {
  const [only] = grounds;
  if (only && grounds.length === 1) return only;
  // A cell is the very same point whoever watches it.
  const seen = new Set(grounds.flatMap((ground) => ground.seen));
  return { seen: [...seen], heard: [...new Set(grounds.flatMap((ground) => ground.heard))].filter((cell) => !seen.has(cell)) };
}
