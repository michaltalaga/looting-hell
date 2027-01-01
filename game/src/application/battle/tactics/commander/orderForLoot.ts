import type { BattleFighter, SideId } from "../../../../domain/battle/battleState";
import { isStanding, lastSideStanding } from "../../../../domain/battle/battleState";
import type { Find } from "../../../../domain/battle/plunder";
import { dearerFirst, knownFinds, lyingFinds } from "../../../../domain/battle/plunder";
import { isSameSpot } from "../../../../domain/battle/point";
import type { TacticalRules } from "../../../../domain/battle/ports/tacticalRules";
import type { TacticalCommand } from "../../../../domain/battle/tacticalCommand";
import type { TacticalState } from "../../../../domain/battle/tacticalState";
import { fightersOf } from "../../../../domain/battle/tacticalState";
import { takesUp } from "../../../../domain/battle/thingsLying";

/**
 * Whom the band sends next for something worth taking, what the camp waits for and then the dearest first: with an enemy about, only for what they have seen and goes in
 * a pack, as nobody fights with both hands full; with the field to themselves for all there is, as they look into every house then.
 * Null while there is nothing more to fetch, or nobody free who has room for it.
 */
export function orderForLoot(state: TacticalState, sideId: SideId, tactics: Pick<TacticalRules, "hasRoomFor">): TacticalCommand | null {
  const { battle } = state;
  if (battle.plunder?.sideId !== sideId) return null;
  const lying = lyingFinds(battle);
  const wanted = lastSideStanding(battle) === sideId ? lying : knownFinds(lying).filter(({ bulk }) => bulk === "pocket");
  const own = fightersOf(state, sideId).filter(isStanding);
  const goesFor = (fighter: BattleFighter, { at }: Find) => isSameSpot(fighter.route.at(-1) ?? fighter.at, at);
  const free = own.filter((fighter) => !lying.some((find) => goesFor(fighter, find)));
  for (const find of wanted.toSorted(dearerFirst)) {
    if (own.some((fighter) => goesFor(fighter, find))) continue;
    const fighterIds = free.filter((fighter) => takesUp(battle, fighter, { find }, tactics)).map(({ id }) => id);
    if (fighterIds.length > 0) return { type: "takeUp", sideId, fighterIds, findId: find.id };
  }
  return null;
}
