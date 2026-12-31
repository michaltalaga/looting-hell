import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { BlowSituation, TraitKind } from "../../../domain/battle/ports/traitKind";
import { metresAcross } from "../../../domain/battle/point";
import { expectedWounds, oddsOf } from "../../../domain/battle/strikes";
import type { Trait } from "../../../domain/battle/trait";
import { numberOf } from "../../../domain/battle/trait";
import { harder } from "./harder";

/** How much worse it is to hit a friend than it is good to hit an enemy. */
const FRIENDS_COUNT = 2;

/** A gun loaded with nails, each `share` as hard as a bullet: they go wide, into everybody up to so many `metres` before whoever shoots, within so many `degrees`, friends too. */
export const nails: TraitKind = {
  id: "nails",
  numbers: ["share", "metres", "degrees"],
  asked: "blow",
  odds: (odds, trait) => harder(odds, numberOf(trait, "share")),
  within: (trait) => numberOf(trait, "metres"),
  alsoStruck: inTheWayOf,
  worth(trait, _, blow, knowledge) {
    return inTheWayOf(trait, blow).reduce((sum, other) => {
      const wounds = Math.min(other.woundsLeft, expectedWounds(oddsOf(blow.state, blow.attacker, other, blow.weapon, knowledge, trait)));
      return sum + (other.sideId === blow.attacker.sideId ? -FRIENDS_COUNT * wounds : wounds);
    }, 0);
  },
};

/** Everybody else before whoever shoots at somebody, near enough and with nothing tall between. */
function inTheWayOf(trait: Trait, { battle, attacker, defender, space }: BlowSituation): readonly BattleFighter[] {
  const aim = Math.atan2(defender.at.x - attacker.at.x, defender.at.z - attacker.at.z);
  const isBefore = ({ at }: BattleFighter) => {
    const off = Math.abs(Math.atan2(at.x - attacker.at.x, at.z - attacker.at.z) - aim);
    return (Math.min(off, 2 * Math.PI - off) * 180) / Math.PI <= numberOf(trait, "degrees") / 2;
  };
  return battle.fighters.filter((other) => other.id !== attacker.id && other.id !== defender.id && isStanding(other) && metresAcross(attacker.at, other.at) <= numberOf(trait, "metres") && isBefore(other) && space.canSee(attacker.at, other.at));
}
