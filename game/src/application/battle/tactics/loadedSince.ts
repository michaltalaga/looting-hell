import type { BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter } from "../../../domain/battle/battleState";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { toLoad } from "../../../domain/battle/toLoad";
import { turnLeft } from "../../../domain/battle/turnLeft";

/** What whoever is done with their turn loads again with the action points they leave: nobody has to tell them to. After a free blow there is no turn left for it. */
export function loadedSince(state: TacticalState, fighterId: BattleFighterId, context: Pick<TacticalKnowledge, "tactics" | "allowance" | "traits">): readonly TacticalFact[] {
  const { activation, battle } = state;
  const fighter = findBattleFighter(battle, fighterId);
  if (!fighter?.unloaded || activation?.fighterId !== fighterId) return [];
  let left = activation.isFree ? 0 : turnLeft(battle, fighter, activation, context).effort.points;
  return toLoad(state, fighter, context).flatMap(({ weapon, points }): readonly TacticalFact[] => {
    if (points > left) return [];
    left -= points;
    return [{ type: "loaded", fighterId, weaponId: weapon.id }];
  });
}
