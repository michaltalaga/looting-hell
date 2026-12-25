import type { BattleFighter, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding, replaceBattleFighter, wounded } from "../../../domain/battle/battleState";
import { notStriking, swinging, turnedTo } from "../../../domain/battle/blow";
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
import { landBlow } from "./landBlow";
import { afterActivation } from "./turns";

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
      return retreat(state, command, context);
    case "endAs":
      return endAs(state, command);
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
  const moving: BattleFighter = { ...fighter, route: found.route, activity: context.playback.gait() };
  const next: TacticalState = { ...state, battle: replaceBattleFighter(state.battle, moving), activation: { fighterId: fighter.id, walked: walked + found.steps, struck } };
  const events: TacticalEvent[] = [{ type: "walked", fighterId: fighter.id, steps: found.steps }];
  const nothingLeft = walked + found.steps >= context.tactics.steps(fighter) && enemiesWithinReach(next, { ...fighter, at: found.to }, context).length === 0;
  if (!nothingLeft) return accepted(next, ...events);
  const ended = afterActivation(next, fighter.id);
  return accepted(ended.state, ...events, ...ended.events);
}

/** The fighter acting starts a strike at an enemy within its reach, who turns to face it. What it does is known only once its blow lands (`landBlow`), which ends its activation. */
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
  const striking = swinging(fighter, target, state.battle.clock, context.playback.strike);
  const battle = replaceBattleFighter(replaceBattleFighter(state.battle, striking), turnedTo(target, fighter));
  return accepted(
    { ...state, battle, activation: { fighterId: fighter.id, walked, struck: true } },
    { type: "swung", attackerId: fighter.id, defenderId: target.id, weaponId: odds.weapon.id },
  );
}

/** The side's fighter acting is done for this round. */
function endActivation(state: TacticalState, command: Extract<TacticalCommand, { type: "endActivation" }>, context: TacticalContext): TacticalOutcome {
  const blocked = turnProblem(state, command.sideId, context);
  if (blocked) return refused(blocked);
  if (!state.activation) return refused({ code: "notActing", fighterId: "" });
  const ended = afterActivation(state, state.activation.fighterId);
  return accepted(ended.state, ...ended.events);
}

/** The side leaves the field, and the other holds it. A blow already swung isn't escaped by leaving: it lands first, and may end the battle itself. */
function retreat(before: TacticalState, command: Extract<TacticalCommand, { type: "retreat" }>, context: TacticalContext): TacticalOutcome {
  if (before.phase === "over") return refused({ code: "wrongPhase" });
  if (!before.battle.sides.some((side) => side.id === command.sideId)) return refused({ code: "unknownSide", sideId: command.sideId });
  const { state, events } = landBlow(before, context, Infinity);
  if (state.phase === "over") return accepted(state, ...events);
  const winner = state.battle.sides.find((side) => side.id !== command.sideId)?.id ?? null;
  return accepted(
    { ...state, phase: "over", activation: null, retreated: command.sideId, battle: { ...state.battle, winner } },
    ...events,
    { type: "retreated", sideId: command.sideId },
    ...(winner ? [{ type: "battleWon", sideId: winner } as const] : []),
  );
}

/** Ends the battle the way it is wanted, whatever was going on, a blow on its way included: the losing side leaves the field if any of it still stands. */
function endAs(state: TacticalState, { winnerId, fallen }: Extract<TacticalCommand, { type: "endAs" }>): TacticalOutcome {
  if (state.phase !== "fighting") return refused({ code: "wrongPhase" });
  const { sides, fighters } = state.battle;
  if (!sides.some((side) => side.id === winnerId)) return refused({ code: "unknownSide", sideId: winnerId });
  const unknown = Object.keys(fallen).find((fighterId) => !findBattleFighter(state.battle, fighterId));
  if (unknown !== undefined) return refused({ code: "unknownFighter", fighterId: unknown });
  const falling = Object.keys(fallen).filter((fighterId) => fighters.some((fighter) => fighter.id === fighterId && isStanding(fighter)));
  const after = fighters.map((fighter) => (falling.includes(fighter.id) ? wounded(fighter, fighter.woundsLeft) : notStriking(fighter)));
  const leaving = sides.find((side) => side.id !== winnerId && after.some((fighter) => fighter.sideId === side.id && isStanding(fighter)))?.id ?? null;
  const injuries = Object.fromEntries(Object.entries(fallen).filter((settled): settled is [string, string] => settled[1] !== null));
  return accepted(
    { ...state, phase: "over", activation: null, retreated: leaving, injuries, battle: { ...state.battle, fighters: after, winner: winnerId } },
    ...falling.map((fighterId) => ({ type: "fighterDown", fighterId }) as const),
    ...(leaving === null ? [] : [{ type: "retreated", sideId: leaving } as const]),
    { type: "battleWon", sideId: winnerId },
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
