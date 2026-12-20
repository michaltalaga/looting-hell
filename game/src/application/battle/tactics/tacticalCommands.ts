import type { BattleFighter, BattleState, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter } from "../../../domain/battle/battleState";
import type { Playback } from "../../../domain/battle/ports/playback";
import type { TacticalKnowledge } from "../../../domain/battle/ports/tacticalRules";
import type { TacticalCommand } from "../../../domain/battle/tacticalCommand";
import type { TacticalEvent } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { zoneOf } from "../../../domain/battle/tacticalState";
import { bestStrike } from "../../../domain/battle/strikes";
import { enemiesWithinReach, walksOf } from "../../../domain/battle/walks";
import type { RandomSource } from "../../../domain/ports/randomSource";

/** The providers one turn-based battle runs on. */
export interface TacticalContext extends TacticalKnowledge {
  readonly playback: Playback;
  readonly random: RandomSource;
}

export type TacticalOutcome =
  | { readonly ok: true; readonly state: TacticalState; readonly events: readonly TacticalEvent[] }
  | { readonly ok: false; readonly refusal: TacticalRefusal };

const accepted = (state: TacticalState, ...events: TacticalEvent[]): TacticalOutcome => ({ ok: true, state, events });
const refused = (refusal: TacticalRefusal): TacticalOutcome => ({ ok: false, refusal });

/** Carries out one command of a turn-based battle. Pure: it reads the state and returns a new one, or says why not. */
export function handleTacticalCommand(state: TacticalState, command: TacticalCommand, context: TacticalContext): TacticalOutcome {
  switch (command.type) {
    case "deploy":
      return deploy(state, command, context);
    case "startBattle":
      return startBattle(state);
    case "activate":
      return activate(state, command, context);
    case "walk":
      return walk(state, command, context);
    case "strike":
      return strike(state, command, context);
    case "endActivation":
      return endActivation(state, command, context);
    case "retreat":
      return retreat(state, command);
  }
}

/** Sets one of the side's fighters down on a free cell of its zone, from the reserve or from where it stood. */
function deploy(state: TacticalState, command: Extract<TacticalCommand, { type: "deploy" }>, { space }: TacticalContext): TacticalOutcome {
  if (state.phase !== "deployment") return refused({ code: "wrongPhase" });
  const fighter = state.reserve.find((one) => one.id === command.fighterId) ?? findBattleFighter(state.battle, command.fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId: command.fighterId });
  if (fighter.sideId !== command.sideId) return refused({ code: "notYourFighter", fighterId: fighter.id });
  const cell = zoneOf(state, command.sideId).find((each) => space.sameCell(each, command.at));
  if (!cell) return refused({ code: "outOfZone" });
  if (state.battle.fighters.some((other) => other.id !== fighter.id && space.sameCell(other.at, cell))) return refused({ code: "noRoom" });
  const centre = { x: state.battle.board.width / 2, z: state.battle.board.depth / 2 };
  const placed: BattleFighter = { ...fighter, at: cell, facing: { x: centre.x - cell.x, z: centre.z - cell.z } };
  const others = state.battle.fighters.filter((other) => other.id !== fighter.id);
  return accepted({ ...state, reserve: state.reserve.filter((one) => one.id !== fighter.id), battle: { ...state.battle, fighters: [...others, placed] } }, { type: "deployed", fighterId: fighter.id });
}

/** Ends setting up once every fighter stands on the board, and begins the first round. */
function startBattle(state: TacticalState): TacticalOutcome {
  if (state.phase !== "deployment") return refused({ code: "wrongPhase" });
  if (state.reserve.length > 0) return refused({ code: "reserveLeft" });
  const first = state.battle.sides[0];
  if (!first || state.battle.sides.some((side) => !state.battle.fighters.some((fighter) => fighter.sideId === side.id))) return refused({ code: "reserveLeft" });
  return accepted({ ...state, phase: "fighting", round: 1, sideToAct: first.id, spent: [], activation: null }, { type: "battleStarted" }, { type: "roundStarted", round: 1 });
}

/** Makes one of the side's fighters that hasn't acted this round the one acting: in place of another only while that one has done nothing. */
function activate(state: TacticalState, command: Extract<TacticalCommand, { type: "activate" }>, context: TacticalContext): TacticalOutcome {
  const blocked = turnProblem(state, command.sideId, context);
  if (blocked) return refused(blocked);
  const fighter = findBattleFighter(state.battle, command.fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId: command.fighterId });
  if (fighter.sideId !== command.sideId) return refused({ code: "notYourFighter", fighterId: fighter.id });
  if (!isStanding(fighter)) return refused({ code: "fighterDown", fighterId: fighter.id });
  if (state.spent.includes(fighter.id)) return refused({ code: "alreadyActed", fighterId: fighter.id });
  const current = state.activation;
  if (current?.fighterId === fighter.id) return accepted(state);
  if (current && (current.walked > 0 || current.struck)) return refused({ code: "anotherActing", fighterId: current.fighterId });
  return accepted({ ...state, activation: { fighterId: fighter.id, walked: 0, struck: false } }, { type: "activated", fighterId: fighter.id });
}

/** The fighter acting walks to a cell it can reach with the steps it has left: never through another fighter, and stopping on coming next to an enemy. */
function walk(state: TacticalState, command: Extract<TacticalCommand, { type: "walk" }>, context: TacticalContext): TacticalOutcome {
  const acting = actingFighter(state, command.sideId, command.fighterId, context);
  if (!acting.ok) return refused(acting.refusal);
  const { fighter, walked, struck } = acting;
  if (struck) return refused({ code: "alreadyStruck" });
  const found = walksOf(state.battle, fighter, context.tactics.steps(fighter) - walked, context).find((each) => context.space.sameCell(each.to, command.to));
  if (!found) return refused({ code: "tooFar" });
  const moving: BattleFighter = { ...fighter, route: found.route, activity: "moving" };
  const next: TacticalState = { ...state, battle: replaceBattleFighter(state.battle, moving), activation: { fighterId: fighter.id, walked: walked + found.steps, struck } };
  const events: TacticalEvent[] = [{ type: "walked", fighterId: fighter.id, steps: found.steps }];
  const nothingLeft = walked + found.steps >= context.tactics.steps(fighter) && enemiesWithinReach(next, { ...fighter, at: found.to }, context).length === 0;
  if (!nothingLeft) return accepted(next, ...events);
  const ended = afterActivation(next, fighter.id);
  return accepted(ended.state, ...events, ...ended.events);
}

/** The fighter acting strikes an enemy within its reach, with the edges the situation gives it; a strike ends its activation. */
function strike(state: TacticalState, command: Extract<TacticalCommand, { type: "strike" }>, context: TacticalContext): TacticalOutcome {
  const acting = actingFighter(state, command.sideId, command.fighterId, context);
  if (!acting.ok) return refused(acting.refusal);
  const { fighter, walked, struck } = acting;
  if (struck) return refused({ code: "alreadyStruck" });
  const target = findBattleFighter(state.battle, command.targetId);
  if (!target) return refused({ code: "unknownFighter", fighterId: command.targetId });
  if (target.sideId === fighter.sideId) return refused({ code: "notAnEnemy", fighterId: target.id });
  if (!isStanding(target)) return refused({ code: "fighterDown", fighterId: target.id });
  const odds = bestStrike(state, fighter, target, walked, context);
  if (!odds) return refused({ code: "tooFar" });
  const outcome = context.tactics.strike(odds, context.random);
  const events: TacticalEvent[] = [
    { type: "struck", attackerId: fighter.id, defenderId: target.id, result: outcome.wounds > 0 ? "wounded" : "missed" },
    { type: "strikeRolled", attackerId: fighter.id, defenderId: target.id, weaponName: odds.weapon.name, attacks: odds.attacks, hits: outcome.hits, criticals: outcome.criticals, wounds: outcome.wounds },
  ];
  const swinging: BattleFighter = { ...fighter, facing: { x: target.at.x - fighter.at.x, z: target.at.z - fighter.at.z }, activity: "striking", recovery: context.playback.strikeSeconds };
  let battle = replaceBattleFighter(state.battle, swinging);
  let takedowns = state.takedowns;
  const woundsLeft = Math.max(0, target.woundsLeft - outcome.wounds);
  if (outcome.wounds > 0) battle = replaceBattleFighter(battle, woundsLeft > 0 ? { ...target, woundsLeft } : { ...target, woundsLeft, activity: "down", route: [], recovery: 0 });
  if (outcome.wounds > 0 && woundsLeft === 0) {
    events.push({ type: "fighterDown", fighterId: target.id });
    takedowns = { ...takedowns, [fighter.id]: (takedowns[fighter.id] ?? 0) + 1 };
  }
  const struckState: TacticalState = { ...state, battle, takedowns, activation: { fighterId: fighter.id, walked, struck: true } };
  const winner = lastSideStanding(battle);
  if (winner) return accepted({ ...struckState, phase: "over", activation: null, battle: { ...battle, winner } }, ...events, { type: "battleWon", sideId: winner });
  const ended = afterActivation(struckState, fighter.id);
  return accepted(ended.state, ...events, ...ended.events);
}

/** The side's fighter acting is done for this round. */
function endActivation(state: TacticalState, command: Extract<TacticalCommand, { type: "endActivation" }>, context: TacticalContext): TacticalOutcome {
  const blocked = turnProblem(state, command.sideId, context);
  if (blocked) return refused(blocked);
  if (!state.activation) return refused({ code: "notActing", fighterId: "" });
  const ended = afterActivation(state, state.activation.fighterId);
  return accepted(ended.state, ...ended.events);
}

/** The side leaves the field, and the other holds it. */
function retreat(state: TacticalState, command: Extract<TacticalCommand, { type: "retreat" }>): TacticalOutcome {
  if (state.phase === "over") return refused({ code: "wrongPhase" });
  if (!state.battle.sides.some((side) => side.id === command.sideId)) return refused({ code: "unknownSide", sideId: command.sideId });
  const winner = state.battle.sides.find((side) => side.id !== command.sideId)?.id ?? null;
  return accepted(
    { ...state, phase: "over", activation: null, retreated: command.sideId, battle: { ...state.battle, winner } },
    { type: "retreated", sideId: command.sideId },
    ...(winner ? [{ type: "battleWon", sideId: winner } as const] : []),
  );
}

/** Why the side can't act now: the battle isn't being fought, it isn't the side's turn, or fighters are still walking or striking. */
function turnProblem(state: TacticalState, sideId: SideId, { playback }: TacticalContext): TacticalRefusal | null {
  if (state.phase !== "fighting") return { code: "wrongPhase" };
  if (state.sideToAct !== sideId) return { code: "notYourTurn" };
  if (playback.busy(state.battle)) return { code: "stillMoving" };
  return null;
}

type Acting = { readonly ok: true; readonly fighter: BattleFighter; readonly walked: number; readonly struck: boolean } | { readonly ok: false; readonly refusal: TacticalRefusal };

/** The side's fighter acting now, if it is the one named. */
function actingFighter(state: TacticalState, sideId: SideId, fighterId: string, context: TacticalContext): Acting {
  const blocked = turnProblem(state, sideId, context);
  if (blocked) return { ok: false, refusal: blocked };
  const fighter = findBattleFighter(state.battle, fighterId);
  if (!fighter || fighter.sideId !== sideId || state.activation?.fighterId !== fighter.id) return { ok: false, refusal: { code: "notActing", fighterId } };
  return { ok: true, fighter, walked: state.activation.walked, struck: state.activation.struck };
}

/** The one side with fighters still standing, once every other has none; null while two or more stand. */
function lastSideStanding(battle: BattleState): SideId | null {
  const standing = battle.sides.filter((side) => battle.fighters.some((fighter) => fighter.sideId === side.id && isStanding(fighter)));
  return standing.length === 1 ? (standing[0]?.id ?? null) : null;
}

/** Marks the fighter as having acted, and hands the turn on: to the other side if it has a fighter yet to act, else back; a new round once all have acted. */
function afterActivation(state: TacticalState, fighterId: string): { state: TacticalState; events: TacticalEvent[] } {
  const spent = [...state.spent, fighterId];
  const events: TacticalEvent[] = [{ type: "activationEnded", fighterId }];
  const ready = (sideId: SideId) => state.battle.fighters.some((fighter) => fighter.sideId === sideId && isStanding(fighter) && !spent.includes(fighter.id));
  const sides = state.battle.sides.map((side) => side.id);
  const after = sides.indexOf(state.sideToAct);
  const next = [...sides.slice(after + 1), ...sides.slice(0, after + 1)].find(ready);
  if (next) return { state: { ...state, spent, activation: null, sideToAct: next }, events };
  const round = state.round + 1;
  // Sides take turns to open a round.
  const opener = sides[(round - 1) % sides.length] as SideId;
  events.push({ type: "roundStarted", round });
  return { state: { ...state, spent: [], activation: null, round, sideToAct: opener }, events };
}
