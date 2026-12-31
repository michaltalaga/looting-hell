import type { BattleFighter } from "./battleState";
import type { TacticalKnowledge } from "./ports/tacticalRules";
import { armsOf } from "./strikes";
import type { TacticalState } from "./tacticalState";
import type { WorkingTrait } from "./traits";
import { traitsWith } from "./traits";
import type { Weapon } from "./weapon";

/** Something that a fighter does only when told to: a blow in place of a plain one, or a call, and the weapon it is done with. */
export interface Asking extends WorkingTrait {
  readonly weapon: Weapon;
}

/** All that a fighter can be told to do besides plain blows, with what they have in hand; each once, though two of their weapons would do. */
export function askingsOf(state: TacticalState, fighter: BattleFighter, knowledge: Pick<TacticalKnowledge, "tactics" | "traits">): readonly Asking[] {
  const all = armsOf(state, fighter, knowledge).flatMap((weapon) => traitsWith(fighter, weapon, knowledge).flatMap(({ trait, kind }) => (kind.asked ? [{ trait, kind, weapon }] : [])));
  return all.filter(({ trait }, at) => all.findIndex((other) => other.trait.id === trait.id) === at);
}
