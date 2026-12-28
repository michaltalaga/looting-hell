import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { doorsOf } from "../../../domain/battle/doors";
import { inBothHands, knownFinds, lyingFinds } from "../../../domain/battle/plunder";
import { lyingPrize } from "../../../domain/battle/prize";
import { isQuarryDown, quarryOf } from "../../../domain/battle/quarry";
import { fightersOf } from "../../../domain/battle/tacticalState";
import { capitalised } from "../../view/words";
import { prizeToGetAwayWith } from "./goalSign";
import type { TacticalSnapshot } from "./tacticalSnapshot";
import { enemiesInSight, hasTheField } from "./tacticalSnapshot";

/** What the player has come for and is to do about it now, in a line; null where there is nothing to do about anything. */
export function goal({ state, sideId }: TacticalSnapshot): string | null {
  if (isQuarryDown(state.battle, sideId)) return `${capitalised(state.battle.quarry?.name ?? "")} is dead: leave whenever you like`;
  const hunted = quarryOf(state.battle, sideId);
  if (hunted) return `Kill ${hunted.quarry.name}`;
  const left = lyingPrize(state.battle);
  if (hasTheField({ state, sideId }) && left?.sideId === sideId) return `Take ${left.name} before you finish`;
  const prize = prizeToGetAwayWith(state, sideId);
  if (!prize) return null;
  return prize.carrierId ? `Carry ${prize.name} out where you came in` : `Take ${prize.name} and carry it out`;
}

/** What the player can do now, and how. */
export function hint(snapshot: TacticalSnapshot, yourTurn: boolean): string {
  const { state, outlook = state, ordered } = snapshot;
  if (state.phase === "walking") return walkingHint(snapshot);
  if (state.phase === "over") return "";
  if (!yourTurn) return waitingHint(snapshot);
  if (snapshot.goesAlongside && (!outlook.activation || ordered?.size)) return "The enemy has nobody left to act this round: send your fighters one after the other, without waiting for them to arrive.";
  if (!outlook.activation) return "Choose one of your fighters who hasn't acted to act. Tab goes to the next one.";
  const acting = findBattleFighter(outlook.battle, outlook.activation.fighterId);
  if (acting && inBothHands(outlook.battle, acting)) return `Click the blue ground to walk there. ${acting.name} can't strike with both hands full.`;
  return "Click the blue ground to walk there, or a red-marked enemy to strike; its tag shows the chance each attack hits.";
}

/** In a fight, while the player can only order ahead. */
function waitingHint({ state, outlook = state, ordered, sideId }: TacticalSnapshot): string {
  if (ordered?.size) return "Your orders are carried out once it is their turn. Escape calls them off.";
  if (outlook.activation) return "Order already what they do next: it waits until they have arrived.";
  const acts = state.sideToAct === sideId ? "They are on their way." : "The enemy acts. Fighters out of sight stay hidden.";
  return `${acts} You can already choose who goes next, and order what they do.`;
}

/** While nobody fights: once an enemy is in sight, how to attack them before they know comes before anything else. */
function walkingHint(snapshot: TacticalSnapshot): string {
  const { state, sideId, picked } = snapshot;
  const { battle } = state;
  if (hasTheField(snapshot)) return `Nobody of the enemy is left. ${battle.plunder || battle.prize ? "All that your fighters have on them as you finish the mission is yours." : "Look about as long as you like, then finish the mission."}`;
  if (picked.size === 0) return "Click one of your fighters to pick them, or hold Shift and drag a box round several.";
  const laden = fightersOf(state, sideId).find((fighter) => picked.has(fighter.id) && inBothHands(battle, fighter));
  if (laden) return `${laden.name} can't strike with both hands full. ${capitalised(inBothHands(battle, laden)?.name ?? "")} is yours once it is on the way out, lit in gold.`;
  if (enemiesInSight(snapshot).length > 0) {
    const hasShooter = fightersOf(state, sideId).some((fighter) => isStanding(fighter) && state.arms[fighter.id]?.some(({ shoots }) => shoots));
    return `Inside the red line they would notice you. Click an enemy to attack: ${hasShooter ? "a shooter picked alone shoots from afar, others strike first only from behind" : "from behind you strike first, from the front they notice you"}.`;
  }
  if (snapshot.lostSight) return "A red light marks where an enemy was last seen. Click where they are to go.";
  return `Click where they are to go,${doorsOf(battle.board).length > 0 ? " a door to open," : ""}${knownFinds(lyingFinds(battle)).length > 0 ? " a thing to take" : ""} or an enemy to attack. Shift and drag picks several, Ctrl+A everybody, Tab the next one.`;
}
