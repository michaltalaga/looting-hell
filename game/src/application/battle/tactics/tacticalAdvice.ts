import { barrierBefore } from "../../../domain/battle/barrier";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { doorsOf } from "../../../domain/battle/doors";
import type { Effort } from "../../../domain/battle/ports/turnAllowance";
import { isLetByAll } from "../../../domain/battle/permit";
import { inBothHands, knownFinds, lyingFinds } from "../../../domain/battle/plunder";
import { cheapest, isToBeHad, mainArmsOf } from "../../../domain/battle/strikes";
import type { Activation, TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import type { ToLoad } from "../../../domain/battle/toLoad";
import { toLoad } from "../../../domain/battle/toLoad";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { capitalised } from "../../presenters/words";
import { lengthTold } from "./lengths";
import { attackWith, pointsTold } from "./pointsTold";
import type { TacticalSnapshot } from "./tacticalSnapshot";
import { enemiesInSight, hasTheField } from "./tacticalSnapshot";

/** What the player has come for and is to do about it now, in a line; null where there is nothing to do about anything. */
export function goal({ state, sideId, context: { goals } }: TacticalSnapshot): string | null {
  const task = goals.map((one) => one.task?.(state, sideId)).find((line) => typeof line === "string");
  return task === undefined ? null : capitalised(task);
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
  if (acting && inBothHands(outlook.battle, acting)) return `Click the ground to walk there. ${acting.name} can't strike with both hands full.`;
  if (snapshot.asked) return `${snapshot.asked.rule} Click an enemy marked red, or ${snapshot.asked.name} again for a plain blow.`;
  return acting ? turnHint(outlook, acting, outlook.activation, snapshot.context) : "";
}

/** What walking and attacking take of whoever acts, and what the lines on the ground say of it; with no attack left, what there is to do about a weapon that has been shot comes first. */
function turnHint(state: TacticalState, acting: BattleFighter, activation: Activation, context: TacticalSnapshot["context"]): string {
  const { tactics, space } = context;
  const { points, steps } = tactics.means(acting, state.battle);
  const { effort } = turnLeft(state.battle, acting, activation, context);
  const arms = mainArmsOf(state, acting, context);
  const [attack, costs] = [attackWith(arms), pointsTold(cheapest(arms, acting, context))];
  const canAttack = arms.some((weapon) => isToBeHad(weapon, acting, effort, context));
  const [empty] = canAttack ? [] : toLoad(state, acting, context);
  const loading = empty ? `${loadingHint(empty, effort)} ` : "";
  if (!space.isSeamless) return `${loading}Click the blue ground to walk there, or a red-marked enemy to strike: both take action points.`;
  const walking = `${loading}Click the ground to walk: a point takes them ${lengthTold(steps / points, space)}.`;
  if (canAttack) return `${walking} Click an enemy marked red to ${attack}: ${costs}. Inside the blue line they can still ${attack} after the walk. The yellow line is how far they ${attack} from there.`;
  if (!empty) return `${walking} They have too few left to ${attack}, which takes ${costs}.`;
  return empty.points >= effort.points ? walking : `${walking} Inside the blue line they can still load after the walk.`;
}

/** How to have a weapon loaded that has been shot, or that there is too little left for it. */
function loadingHint({ weapon: { name }, points }: ToLoad, effort: Effort): string {
  if (points > effort.points) return `The ${name} is empty, and too few points are left to load it: the next shot will take more.`;
  return `The ${name} is empty: click Load over their head, or end the turn, and it is loaded for ${pointsTold(points)}.`;
}

/** In a fight, while the player can only order ahead. */
function waitingHint({ state, outlook = state, ordered, sideId }: TacticalSnapshot): string {
  if (ordered?.size) return "Your orders are carried out once it is their turn. Escape or a right click calls them off.";
  if (outlook.activation) return "Order already what they do next: it waits until they have arrived.";
  const acts = state.sideToAct === sideId ? "They are on their way." : "The enemy acts. Fighters out of sight stay hidden.";
  return `${acts} You can already choose who goes next, and order what they do.`;
}

/** While nobody fights: once an enemy is in sight, how to attack them before they know comes before anything else. */
function walkingHint(snapshot: TacticalSnapshot): string {
  const { state, sideId, picked } = snapshot;
  const { battle } = state;
  const barrier = barrierBefore(battle, sideId);
  if (barrier && hasTheField(snapshot)) return `Nobody of the enemy is left. Click ${barrier.name}, and whoever is picked breaks it down.`;
  if (hasTheField(snapshot)) return `Nobody of the enemy is left. ${battle.plunder || battle.prize ? "All that your fighters have on them as you finish the mission is yours." : "Look about as long as you like, then finish the mission."}`;
  if (state.permit?.shown) return "Nobody does anything until they have read it.";
  if (isLetByAll(state, sideId)) return `They let you pass. ${battle.prize ? `Walk by and take ${battle.prize.name}, or finish the mission.` : "Look about as long as you like, then finish the mission."}`;
  if (picked.size === 0) return "Click one of your fighters to pick them, or hold Shift and drag a box round several.";
  const laden = fightersOf(state, sideId).find((fighter) => picked.has(fighter.id) && inBothHands(battle, fighter));
  if (laden) return `${laden.name} can't strike with both hands full. ${capitalised(inBothHands(battle, laden)?.name ?? "")} is yours once it is on the way out, lit in gold.`;
  if (enemiesInSight(snapshot).length > 0) {
    const hasShooter = fightersOf(state, sideId).some((fighter) => isStanding(fighter) && state.arms[fighter.id]?.some(({ shoots }) => shoots));
    return `Where they watch they would notice you: point at one to see their ground, or hold Left Alt for all of it. Click an enemy to attack: ${hasShooter ? "a shooter picked alone shoots from afar, others strike first only from behind" : "from behind you strike first, from the front they notice you"}.`;
  }
  if (snapshot.lostSight) return "A red light marks where an enemy was last seen. Click where they are to go.";
  return `Click where they are to go,${doorsOf(battle.board).length > 0 ? " a door to open," : ""}${knownFinds(lyingFinds(battle)).length > 0 ? " a thing to take," : ""}${barrier ? ` ${barrier.name} to break down,` : ""} or an enemy to attack. Shift and drag picks several, Ctrl+A everybody, Tab the next one.`;
}
