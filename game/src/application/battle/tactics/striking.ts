import type { BattleFighter } from "../../../domain/battle/battleState";
import { swinging } from "../../../domain/battle/blow";
import { metresBetween } from "../../../domain/battle/point";
import type { Playback } from "../../../domain/battle/ports/playback";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import type { Weapon } from "../../../domain/battle/weapon";

/** The attacker, who begins to strike or shoot at a target now, plainly or with the trait asked for: for how long depends on the weapon, and on how far off the target is. */
export function striking(attacker: BattleFighter, target: BattleFighter, weapon: Weapon, { battle }: TacticalState, playback: Playback, traitId?: string): BattleFighter {
  return swinging(attacker, target, weapon, battle.clock, playback.strike(weapon, metresBetween(attacker.at, target.at)), traitId);
}
