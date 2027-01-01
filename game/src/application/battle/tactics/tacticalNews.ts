import type { AilmentKind } from "../../../domain/battle/ailments";
import type { BattleFighterId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { findOf } from "../../../domain/battle/plunder";
import { prizeToGetAwayWith } from "../../../domain/battle/prize";
import type { BattleNews, BlowsAftermath, StrikeRolled } from "../../../domain/battle/tacticalEvents";
import { capitalised, listed } from "../../presenters/words";
import type { TacticalSnapshot } from "./tacticalSnapshot";
import { enemiesInSight } from "./tacticalSnapshot";

/** The last thing worth telling, in a line. */
export function newsLine(news: BattleNews, snapshot: TacticalSnapshot): string {
  const nameOf = (fighterId: BattleFighterId) => findBattleFighter(snapshot.state.battle, fighterId)?.name ?? fighterId;
  switch (news.type) {
    case "strikeRolled":
      return `${strikeLine(news, snapshot)}${aftermathLine(news, snapshot)}${heardLine(snapshot)}`;
    case "hurt":
      return `${nameOf(news.fighterId)} loses blood.`;
    case "called":
      return `${nameOf(news.fighterId)} calls whoever can hear it.${heardLine(snapshot)}`;
    case "fightBegan":
      return news.cause.type === "noticed" ? `${nameOf(news.cause.by)} has noticed ${nameOf(news.cause.whom)}.` : `${nameOf(news.cause.by)} falls upon ${nameOf(news.cause.whom)}.`;
    case "sighted": {
      // More of them may have come in sight by the time everybody stands.
      const others = Math.max(news.whom.length, snapshot.awaitsOrder ? enemiesInSight(snapshot).length : 0) - 1;
      return `${nameOf(news.whom[0] as BattleFighterId)}${others > 0 ? ` and ${others} more` : ""} in sight.${snapshot.awaitsOrder ? " Time stands still until you give an order." : ""}`;
    }
    case "permitAsked":
      return `${nameOf(news.cause.by)} has noticed ${nameOf(news.cause.whom)}, and wants to see your permit.`;
    case "permitAccepted":
      return `Your permit is in order. ${news.who.length > 1 ? "They let" : `${nameOf(news.by)} lets`} you pass.`;
    case "joinedFight":
      return `${nameOf(news.cause.by)} has noticed the fight${news.aware.length > 1 ? ` and brings ${news.aware.length - 1} more` : ""}.`;
    case "cameOut":
      return `${snapshot.seen.has(news.fighterId) ? nameOf(news.fighterId) : "Somebody"} comes out of the small door in ${snapshot.state.battle.barrier?.name}.`;
    case "brokenDown":
      return `${capitalised(snapshot.state.battle.barrier?.name ?? "")} gives way to ${nameOf(news.fighterId)}.`;
    case "prizeTaken":
      return `${nameOf(news.fighterId)} takes up ${snapshot.state.battle.prize?.name}.${prizeToGetAwayWith(snapshot.state, snapshot.sideId) ? " Now out with it, the way you came in." : ""}`;
    case "prizeDropped":
      return `${nameOf(news.fighterId)} falls and drops ${snapshot.state.battle.prize?.name}.`;
    case "findsSeen":
      return `${nameOf(news.by)} has found ${thingsOf(news.findIds, snapshot)}.`;
    case "findTaken": {
      const find = findOf(snapshot.state.battle, news.findId);
      return find?.bulk === "hands" ? `${nameOf(news.fighterId)} takes ${find.name} in both hands, and can't strike until they put it down.` : `${nameOf(news.fighterId)} puts ${find?.name} in their backpack.`;
    }
    case "findsDropped": {
      const fighter = findBattleFighter(snapshot.state.battle, news.fighterId);
      const things = thingsOf(news.laid.map(({ findId }) => findId), snapshot);
      return fighter && !isStanding(fighter) ? `${fighter.name} falls and drops ${things}.` : `${nameOf(news.fighterId)} puts down ${things}.`;
    }
  }
}

/** What each thing a blow may leave somebody with does to them, told right after the blow. */
const LEFT_WITH: Readonly<Record<AilmentKind, string | null>> = {
  stunned: "is stunned and loses the next turn",
  bleeding: "bleeds",
  lamed: "won't get far in the next turn",
  numb: "will hit less in the next turn",
  steady: null,
};

/** What else came of a blow: what it left somebody with, and into what or whom it sent them. */
function aftermathLine({ defenderId }: StrikeRolled, { state, cameOfIt = [] }: TacticalSnapshot): string {
  const nameOf = (fighterId: BattleFighterId) => findBattleFighter(state.battle, fighterId)?.name ?? fighterId;
  const left = cameOfIt.flatMap((event) => (event.type === "ailed" && LEFT_WITH[event.ailment.kind] ? [` ${nameOf(event.fighterId)} ${LEFT_WITH[event.ailment.kind]}.`] : []));
  const crashed = cameOfIt.filter(isCrash);
  const runInto = crashed.filter(({ fighterId }) => fighterId !== defenderId).map(({ fighterId }) => nameOf(fighterId));
  return `${crashed.length > 0 ? ` ${nameOf(defenderId)} is sent flying into ${runInto.length > 0 ? listed(runInto) : "something hard"}.` : ""}${left.join("")}`;
}

const isCrash = (event: BlowsAftermath): event is Extract<BlowsAftermath, { type: "hurt" }> => event.type === "hurt" && event.how === "crashed";

/** These things by name, such as "the painting and the silver chalice". */
function thingsOf(findIds: readonly string[], { state }: TacticalSnapshot): string {
  return listed(findIds.flatMap((id) => findOf(state.battle, id)?.name ?? []));
}

/** That others heard it: who, only where the player sees them. */
function heardLine({ state, seen, heardBy }: TacticalSnapshot): string {
  if (!heardBy) return "";
  return ` ${seen.has(heardBy) ? findBattleFighter(state.battle, heardBy)?.name ?? heardBy : "Somebody out of sight"} heard it and comes to look.`;
}

/** What a strike's dice did, such as "Old Trui strikes Hans (Cleaver) and hits." What damage it did is shown beside whoever has them. */
function strikeLine(strike: StrikeRolled, { state }: TacticalSnapshot): string {
  const nameOf = (fighterId: BattleFighterId) => state.battle.fighters.find((fighter) => fighter.id === fighterId)?.name ?? fighterId;
  const defender = state.battle.fighters.find((fighter) => fighter.id === strike.defenderId);
  const opening = `${nameOf(strike.attackerId)} strikes ${nameOf(strike.defenderId)} (${[strike.weaponName, ...(strike.traitName ? [strike.traitName] : [])].join(", ")})`;
  if (strike.hits === 0) return `${opening} and misses.`;
  return `${opening}${defender && !isStanding(defender) ? `. ${defender.name} falls.` : " and hits."}`;
}
