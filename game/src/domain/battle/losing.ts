import type { BattleFighter, BattleFighterId } from "./battleState";
import { isStanding } from "./battleState";
import type { TacticalFact } from "./tacticalEvents";

/** Somebody losing wounds to no blow, but to what one of this fighter's did to them; they fall where those are the last. */
export function losing(fighter: BattleFighter, wounds: number, by: BattleFighterId, how: Extract<TacticalFact, { type: "hurt" }>["how"]): readonly TacticalFact[] {
  if (!isStanding(fighter)) return [];
  const hurt: TacticalFact = { type: "hurt", fighterId: fighter.id, by, wounds, how };
  return wounds >= fighter.woundsLeft ? [hurt, { type: "fighterDown", fighterId: fighter.id, by }] : [hurt];
}
