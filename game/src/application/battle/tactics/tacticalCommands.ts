import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, lastSideStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { Door } from "../../../domain/battle/doors";
import { findDoor, isAtDoor, isDoorOpen, isDoorwayFree, turning } from "../../../domain/battle/doors";
import { passesClear } from "../../../domain/battle/passing";
import type { FreeWalk } from "../../../domain/battle/ports/freeWalk";
import type { GuardDuty } from "../../../domain/battle/ports/guardDuty";
import type { Playback } from "../../../domain/battle/ports/playback";
import { inBothHands, lyingFinds } from "../../../domain/battle/plunder";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import { isSameSpot, metresBetween } from "../../../domain/battle/point";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalFact, Way } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { Activation, Deed, DoorErrand, TacticalState } from "../../../domain/battle/tacticalState";
import { isInFight } from "../../../domain/battle/tacticalState";
import { bestStrike, weaponsReaching } from "../../../domain/battle/strikes";
import { takesUp } from "../../../domain/battle/thingsLying";
import { turnLeft } from "../../../domain/battle/turnLeft";
import { walksOf } from "../../../domain/battle/walks";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { lettingGoOf } from "./lettingGo";
import { landBlow } from "./landBlow";
import { loadingUp } from "./loadingUp";
import { settingOut } from "./settingOut";
import { striking } from "./striking";
import { afterActivation } from "./turns";
import { waysToStrike } from "./waysToStrike";
import { mayFinish, mayRetreat } from "./winning";

/** The providers one turn-based battle runs on. */
export interface TacticalContext extends TacticalKnowledge {
  readonly playback: Playback;
  readonly walk: FreeWalk;
  readonly duty: GuardDuty;
  readonly random: RandomSource;
}

export type TacticalOutcome =
  | { readonly ok: true; readonly state: TacticalState; readonly events: readonly TacticalFact[] }
  | { readonly ok: false; readonly refusal: TacticalRefusal };

/** The battle with these things happened in it. */
const accepted = (state: TacticalState, ...events: readonly TacticalFact[]): Extract<TacticalOutcome, { ok: true }> => ({ ok: true, state: applyTacticalEvents(state, events), events });
/** The same, with this fighter still on its way to where the events have it: walking there, or swinging its weapon. */
const underWay = (fighter: BattleFighter, state: TacticalState, ...events: readonly TacticalFact[]): TacticalOutcome => {
  const outcome = accepted(state, ...events);
  return { ...outcome, state: { ...outcome.state, battle: replaceBattleFighter(outcome.state.battle, fighter) } };
};
const refused = (refusal: TacticalRefusal): TacticalOutcome => ({ ok: false, refusal });

/** Carries out one command of a turn-based battle. Pure: it reads the state and returns a new one, or says why not. */
export function handleTacticalCommand(state: TacticalState, command: TacticalCommand, context: TacticalContext): TacticalOutcome {
  switch (command.type) {
    case "send":
      return send(state, command, context);
    case "attack":
      return attack(state, command, context);
    case "useDoor":
      return useDoor(state, command, context);
    case "takeUp":
      return takeUp(state, command, context);
    case "putDown":
      return putDown(state, command, context);
    case "activate":
      return activate(state, command, context);
    case "deactivate":
      return deactivate(state, command, context);
    case "walk":
      return walk(state, command, context);
    case "strike":
      return strike(state, command, context);
    case "endActivation":
      return endActivation(state, command, context);
    case "retreat":
      return retreat(state, command, context);
    case "finish":
      return finish(state, command, context);
    case "endAs":
      return endAs(state, command, context);
  }
}

/** All of these set out for a spot together, while their side walks about freely. */
function send(state: TacticalState, { sideId, fighterIds, to }: Extract<TacticalCommand, { type: "send" }>, { walk }: TacticalContext): TacticalOutcome {
  const problem = walkingProblem(state, sideId, fighterIds);
  return problem ? refused(problem) : setOut(state, walk.waysTo(state.battle, fighterIds, to), null);
}

/** All of these set out to where one of their weapons reaches an enemy who knows nothing of them. */
function attack(state: TacticalState, { sideId, fighterIds, targetId }: Extract<TacticalCommand, { type: "attack" }>, context: TacticalContext): TacticalOutcome {
  const problem = walkingProblem(state, sideId, fighterIds);
  if (problem) return refused(problem);
  const target = findBattleFighter(state.battle, targetId);
  if (!target) return refused({ code: "unknownFighter", fighterId: targetId });
  if (target.sideId === sideId) return refused({ code: "notAnEnemy", fighterId: targetId });
  if (!isStanding(target)) return refused({ code: "fighterDown", fighterId: targetId });
  const ways = waysToStrike(state, fighterIds, target, context);
  const areLaden = ways.length === 0 && fighterIds.every((id) => inBothHands(state.battle, { id }));
  return areLaden ? refused({ code: "handsFull", fighterId: fighterIds[0] as string }) : setOut(state, ways, targetId);
}

/** Opens or closes a door: at once in a fight, by the one acting beside it; else whoever of these is nearest goes there and does it. */
function useDoor(state: TacticalState, { sideId, fighterIds, doorId }: Extract<TacticalCommand, { type: "useDoor" }>, context: TacticalContext): TacticalOutcome {
  const door = findDoor(state.battle, doorId);
  if (!door) return refused({ code: "unknownDoor", doorId });
  if (state.phase === "fighting") return turnDoor(state, sideId, door, context);
  const problem = walkingProblem(state, sideId, fighterIds);
  if (problem) return refused(problem);
  const metres = ({ at }: BattleFighter) => metresBetween(door.ground.at, at);
  const [nearest] = state.battle.fighters.filter(({ id }) => fighterIds.includes(id)).toSorted((one, other) => metres(one) - metres(other));
  const ways = nearest ? context.walk.waysWhere(state.battle, [nearest.id], (_, cell) => isAtDoor(door, cell, context.space)) : [];
  return setOut(state, ways, null, { doorId, opens: !isDoorOpen(state.battle, door) });
}

function turnDoor(state: TacticalState, sideId: SideId, door: Door, context: TacticalContext): TacticalOutcome {
  const acting = actingFighter(state, sideId, state.activation?.fighterId ?? "", "useDoor", context);
  if (!acting.ok) return refused(acting.refusal);
  if (!isAtDoor(door, acting.fighter.at, context.space)) return refused({ code: "notAtDoor" });
  if (isDoorOpen(state.battle, door) && !isDoorwayFree(door, state.battle)) return refused({ code: "doorwayTaken" });
  return accepted(state, turning(door, acting.fighter, state.battle));
}

/** Whoever of these is nearest to something worth taking goes there for it, of those with room for it; one already on the way to another only where nobody else can. */
function takeUp(state: TacticalState, { sideId, fighterIds, findId }: Extract<TacticalCommand, { type: "takeUp" }>, { walk, tactics }: TacticalContext): TacticalOutcome {
  const problem = walkingProblem(state, sideId, fighterIds);
  if (problem) return refused(problem);
  const { battle } = state;
  const find = lyingFinds(battle).find(({ id }) => id === findId);
  if (!find) return refused({ code: "unknownFind", findId });
  const able = battle.fighters.filter((fighter) => fighterIds.includes(fighter.id) && takesUp(battle, fighter, { find }, tactics));
  if (able.length === 0) return refused({ code: "noRoom" });
  const isBusy = ({ route }: BattleFighter) => lyingFinds(battle).some((other) => other !== find && isSameSpot(other.at, route.at(-1) ?? find.at));
  const metres = (fighter: BattleFighter) => metresBetween(find.at, fighter.at);
  const [nearest] = able.toSorted((one, other) => Number(isBusy(one)) - Number(isBusy(other)) || metres(one) - metres(other));
  return setOut(state, nearest ? walk.waysTo(battle, [nearest.id], find.at) : [], null);
}

/** What is in both hands of one of a side comes to lie beside them: while it walks about freely anybody's, in a fight that of the one acting, and it costs them nothing. */
function putDown(state: TacticalState, { sideId, fighterId }: Extract<TacticalCommand, { type: "putDown" }>, context: TacticalContext): TacticalOutcome {
  const acting = state.phase === "fighting" ? actingFighter(state, sideId, fighterId, "putDown", context) : null;
  const problem = acting ? (acting.ok ? null : acting.refusal) : walkingProblem(state, sideId, [fighterId]);
  if (problem) return refused(problem);
  const fighter = findBattleFighter(state.battle, fighterId) as BattleFighter;
  const held = inBothHands(state.battle, fighter);
  return held ? accepted(state, ...lettingGoOf(state, fighter, [held], false, context)) : refused({ code: "handsFree", fighterId });
}

/** Those who have a way are on it now; the others stay where they are. */
function setOut(state: TacticalState, ways: readonly Way[], targetId: string | null, errand?: DoorErrand): TacticalOutcome {
  if (ways.length === 0) return refused({ code: "nobodySent" });
  return { ok: true, ...settingOut(state, { type: "sent", ways, targetId, ...(errand ? { errand } : {}) }) };
}

/** Why these can't be sent anywhere: their side doesn't walk about freely, or one of them can't go. */
function walkingProblem(state: TacticalState, sideId: SideId, fighterIds: readonly string[]): TacticalRefusal | null {
  if (state.phase !== "walking") return { code: "wrongPhase" };
  if (fighterIds.length === 0) return { code: "nobodySent" };
  for (const fighterId of fighterIds) {
    const fighter = findBattleFighter(state.battle, fighterId);
    if (!fighter) return { code: "unknownFighter", fighterId };
    if (fighter.sideId !== sideId) return { code: "notYourFighter", fighterId };
    if (!isStanding(fighter)) return { code: "fighterDown", fighterId };
  }
  return null;
}

/** Makes one of the side's fighters that hasn't acted this round the one acting: in place of another only while that one has done nothing. */
function activate(state: TacticalState, command: Extract<TacticalCommand, { type: "activate" }>, context: TacticalContext): TacticalOutcome {
  const blocked = turnProblem(state, command.sideId, context, context.turns.goesAlongside(state));
  if (blocked) return refused(blocked);
  const fighter = findBattleFighter(state.battle, command.fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId: command.fighterId });
  if (fighter.sideId !== command.sideId) return refused({ code: "notYourFighter", fighterId: fighter.id });
  if (!isStanding(fighter)) return refused({ code: "fighterDown", fighterId: fighter.id });
  if (!isInFight(state, fighter)) return refused({ code: "notInFight", fighterId: fighter.id });
  if (!context.turns.isYetToAct(state, fighter)) return refused({ code: "alreadyActed", fighterId: fighter.id });
  const current = state.activation;
  if (current?.fighterId === fighter.id) return accepted(state);
  if (current && context.allowance.hasBegun(current)) return refused({ code: "anotherActing", fighterId: current.fighterId });
  return accepted(state, { type: "activated", fighterId: fighter.id });
}

/** Nobody of the side acts any more, and it is still their turn: only while the one acting has done nothing. */
function deactivate(state: TacticalState, { sideId }: Extract<TacticalCommand, { type: "deactivate" }>, context: TacticalContext): TacticalOutcome {
  const blocked = turnProblem(state, sideId, context, context.turns.goesAlongside(state));
  if (blocked) return refused(blocked);
  const { activation } = state;
  if (!activation) return refused({ code: "notActing", fighterId: "" });
  if (context.allowance.hasBegun(activation)) return refused({ code: "alreadyBegun", fighterId: activation.fighterId });
  return accepted(state, { type: "deactivated", fighterId: activation.fighterId });
}

/** The fighter acting walks to a cell it can reach with the steps it has left: never through another fighter, and stopping on coming next to an enemy. Where others of its side may still be on their way, it sets out only once it won't walk into them. */
function walk(state: TacticalState, command: Extract<TacticalCommand, { type: "walk" }>, context: TacticalContext): TacticalOutcome {
  const acting = actingFighter(state, command.sideId, command.fighterId, "walk", context, context.turns.goesAlongside(state));
  if (!acting.ok) return refused(acting.refusal);
  const { fighter, activation } = acting;
  if (fighter.route.length > 0) return refused({ code: "stillMoving" });
  const { steps: stepsLeft } = turnLeft(state.battle, fighter, activation, context);
  const found = walksOf(state.battle, fighter, stepsLeft, context).find((each) => context.space.sameCell(each.to, command.to));
  if (!found) return refused({ code: "tooFar" });
  const { steps, route } = found;
  const others = state.battle.fighters.filter((other) => isStanding(other) && other.route.length > 0);
  if (!passesClear({ at: fighter.at, route }, others)) return refused({ code: "stillMoving" });
  return underWay({ ...fighter, route, activity: context.playback.gait() }, state, { type: "walked", fighterId: fighter.id, steps, route });
}

/** The fighter acting starts a strike at an enemy within its reach, who turns to face it. What it does is known only once its blow lands (`landBlow`). */
function strike(state: TacticalState, command: Extract<TacticalCommand, { type: "strike" }>, context: TacticalContext): TacticalOutcome {
  const acting = actingFighter(state, command.sideId, command.fighterId, "strike", context);
  if (!acting.ok) return refused(acting.refusal);
  const { fighter, activation } = acting;
  const target = findBattleFighter(state.battle, command.targetId);
  if (!target) return refused({ code: "unknownFighter", fighterId: command.targetId });
  if (target.sideId === fighter.sideId) return refused({ code: "notAnEnemy", fighterId: target.id });
  if (!isStanding(target)) return refused({ code: "fighterDown", fighterId: target.id });
  const plan = bestStrike(state, fighter, target, turnLeft(state.battle, fighter, activation, context).effort, context);
  if (!plan) return refused(whyNoBlow(state, fighter, target, context));
  const { weapon, points } = plan.first;
  return underWay(striking(fighter, target, weapon, state, context.playback), state, { type: "swung", attackerId: fighter.id, defenderId: target.id, weaponId: weapon.id, points });
}

/** Why there is no blow to be had at this enemy. */
function whyNoBlow(state: TacticalState, fighter: BattleFighter, target: BattleFighter, context: TacticalContext): TacticalRefusal {
  if (inBothHands(state.battle, fighter)) return { code: "handsFull", fighterId: fighter.id };
  return { code: weaponsReaching(state, fighter, target, context).length > 0 ? "tooFewPoints" : "tooFar" };
}

/** The side's fighter acting is done for this round. */
function endActivation(state: TacticalState, command: Extract<TacticalCommand, { type: "endActivation" }>, context: TacticalContext): TacticalOutcome {
  const blocked = turnProblem(state, command.sideId, context, context.turns.goesAlongside(state));
  if (blocked) return refused(blocked);
  if (!state.activation) return refused({ code: "notActing", fighterId: "" });
  return accepted(state, ...afterActivation(state, state.activation.fighterId, context.turns));
}

/** The side leaves the field, and the other holds it. A blow already swung isn't escaped by leaving: it lands first, and where it fells the last of a side, there is nobody left to flee, or to flee from. */
function retreat(before: TacticalState, command: Extract<TacticalCommand, { type: "retreat" }>, context: TacticalContext): TacticalOutcome {
  if (!mayRetreat(before)) return refused({ code: "wrongPhase" });
  if (!before.battle.sides.some((side) => side.id === command.sideId)) return refused({ code: "unknownSide", sideId: command.sideId });
  const { state, events } = landBlow(before, context, Infinity);
  if (lastSideStanding(state.battle)) return { ok: true, state, events };
  const winner = state.battle.sides.find((side) => side.id !== command.sideId)?.id;
  const left = accepted(state, { type: "retreated", sideId: command.sideId }, ...(winner ? [{ type: "battleWon", sideId: winner } as const] : []));
  return { ...left, events: [...events, ...left.events] };
}

/** The side has done what it takes to win, and says so. In a fight a blow already swung lands first. */
function finish(before: TacticalState, { sideId }: Extract<TacticalCommand, { type: "finish" }>, context: TacticalContext): TacticalOutcome {
  if (before.phase === "over") return refused({ code: "wrongPhase" });
  if (!mayFinish(before, sideId, context.goals)) return refused({ code: "enemyStanding" });
  const { state, events } = landBlow(before, context, Infinity);
  if (state.phase === "over") return { ok: true, state, events };
  const done = accepted(state, { type: "battleWon", sideId });
  return { ...done, events: [...events, ...done.events] };
}

/** Ends the battle the way it is wanted, whatever was going on, a blow on its way included: the losing side leaves the field if any of it still stands, and the winners have on them all they could have taken. */
function endAs(state: TacticalState, { winnerId, fallen }: Extract<TacticalCommand, { type: "endAs" }>, context: TacticalContext): TacticalOutcome {
  if (state.phase === "over") return refused({ code: "wrongPhase" });
  const { sides, fighters } = state.battle;
  if (!sides.some((side) => side.id === winnerId)) return refused({ code: "unknownSide", sideId: winnerId });
  const unknown = Object.keys(fallen).find((fighterId) => !findBattleFighter(state.battle, fighterId));
  if (unknown !== undefined) return refused({ code: "unknownFighter", fighterId: unknown });
  const falling = Object.keys(fallen).filter((fighterId) => fighters.some((fighter) => fighter.id === fighterId && isStanding(fighter)));
  const leaving = fighters.find((fighter) => fighter.sideId !== winnerId && isStanding(fighter) && !falling.includes(fighter.id));
  const injuries = Object.fromEntries(Object.entries(fallen).filter((settled): settled is [string, string] => settled[1] !== null));
  const fell: readonly TacticalFact[] = [{ type: "endedByHand", injuries }, ...falling.map((fighterId) => ({ type: "fighterDown", fighterId, by: null }) as const)];
  const laden = loadingUp(applyTacticalEvents(state, fell), winnerId, context);
  return accepted(
    state,
    ...fell,
    ...laden.events,
    ...(leaving ? [{ type: "retreated", sideId: leaving.sideId } as const] : []),
    { type: "battleWon", sideId: winnerId },
  );
}

/** Why the side can't act now: the battle isn't being fought, it isn't the side's turn, or fighters are still walking or striking, where that has to be waited for. */
function turnProblem(state: TacticalState, sideId: SideId, { playback }: TacticalContext, isMeanwhile = false): TacticalRefusal | null {
  if (state.phase !== "fighting") return { code: "wrongPhase" };
  if (state.sideToAct !== sideId) return { code: "notYourTurn" };
  if (!isMeanwhile && playback.busy(state.battle)) return { code: "stillMoving" };
  return null;
}

type Acting = { readonly ok: true; readonly fighter: BattleFighter; readonly activation: Activation } | { readonly ok: false; readonly refusal: TacticalRefusal };

/** The side's fighter acting now, if it is the one named and may still do this in its turn. */
function actingFighter(state: TacticalState, sideId: SideId, fighterId: string, deed: Deed["type"], context: TacticalContext, isMeanwhile = false): Acting {
  const blocked = turnProblem(state, sideId, context, isMeanwhile);
  if (blocked) return { ok: false, refusal: blocked };
  const { activation } = state;
  const fighter = findBattleFighter(state.battle, fighterId);
  if (!fighter || fighter.sideId !== sideId || activation?.fighterId !== fighter.id) return { ok: false, refusal: { code: "notActing", fighterId } };
  const forbidden = context.allowance.forbids(deed, activation, context.tactics.means(fighter, state.battle));
  return forbidden ? { ok: false, refusal: forbidden } : { ok: true, fighter, activation };
}
