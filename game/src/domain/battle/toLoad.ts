import type { BattleFighter } from "./battleState";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import { armsOf, isLoaded } from "./strikes";
import type { TacticalState } from "./tacticalState";
import { loadingOf } from "./traits";
import type { Weapon } from "./weapon";

/** A weapon that has been shot and waits to be loaded, and the action points that takes whoever has it. */
export interface ToLoad {
  readonly weapon: Weapon;
  readonly points: number;
}

const NOTHING: readonly never[] = [];

/** All that a fighter has to load before they can shoot it for no more than a shot takes. */
export function toLoad(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics" | "traits">): readonly ToLoad[] {
  if (!fighter.unloaded) return NOTHING;
  return armsOf(state, fighter, knowledge).filter((weapon) => !isLoaded(weapon, fighter)).map((weapon) => ({ weapon, points: loadingOf(fighter, weapon, knowledge) }));
}
