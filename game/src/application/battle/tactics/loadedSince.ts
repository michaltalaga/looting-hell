import type { BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter } from "../../../domain/battle/battleState";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { armsOf, isLoaded } from "../../../domain/battle/strikes";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { loadingOf } from "../../../domain/battle/traits";
import { turnLeft } from "../../../domain/battle/turnLeft";

/** What whoever is done with their turn loads again with the action points they leave: nobody has to tell them to. After a free blow there is no turn left for it. */
export function loadedSince(state: TacticalState, fighterId: BattleFighterId, context: Pick<TacticalKnowledge, "tactics" | "allowance" | "traits">): readonly TacticalFact[] {
  const { activation, battle } = state;
  const fighter = findBattleFighter(battle, fighterId);
  if (!fighter?.unloaded || activation?.fighterId !== fighterId) return [];
  let left = activation.isFree ? 0 : turnLeft(battle, fighter, activation, context).effort.points;
  return armsOf(state, fighter, context).flatMap((weapon): readonly TacticalFact[] => {
    const takes = loadingOf(fighter, weapon, context);
    if (isLoaded(weapon, fighter) || takes > left) return [];
    left -= takes;
    return [{ type: "loaded", fighterId, weaponId: weapon.id }];
  });
}
