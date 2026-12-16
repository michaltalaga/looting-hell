import type { BattleEvent } from "../../domain/battle/battleEvents";
import type { BattleRefusal } from "../../domain/battle/battleRefusal";
import type { BattleFighter, BattleState, Order } from "../../domain/battle/battleState";
import { findBattleFighter, HOLD, isStanding, replaceBattleFighter } from "../../domain/battle/battleState";
import type { BattleFlow, FlowContext } from "../../domain/battle/ports/battleFlow";
import type { Point } from "../../domain/battle/point";
import { centreOf } from "../../domain/battle/point";
import type { Stats } from "../../domain/model/stats";
import type { WarbandType } from "../../domain/model/warband";

/** Every change of a battle from outside its flow: setting fighters down, giving orders, changing a fighter's stats, clearing a side, dropping a bomb. */
export type BattleCommand =
  | { readonly type: "place"; readonly sideId: string; readonly recruitId: string; readonly at: Point }
  | { readonly type: "order"; readonly sideId: string; readonly fighterId: string; readonly order: Order }
  | { readonly type: "setStats"; readonly sideId: string; readonly fighterId: string; readonly stats: Stats }
  | { readonly type: "clearSide"; readonly sideId: string }
  // A bomb dropped on the board from outside the battle, as the skirmish's tryout lets a player do: it hurts both sides.
  | { readonly type: "bomb"; readonly at: Point };

export type BattleOutcome =
  | { readonly ok: true; readonly state: BattleState; readonly events: readonly BattleEvent[] }
  | { readonly ok: false; readonly refusal: BattleRefusal };

/** The providers one battle runs on. Its space is made for its board. */
export interface BattleContext extends FlowContext {
  readonly flow: BattleFlow;
  readonly warbandTypes: readonly WarbandType[];
}

const accepted = (state: BattleState, ...events: BattleEvent[]): BattleOutcome => ({ ok: true, state, events });
const refused = (refusal: BattleRefusal): BattleOutcome => ({ ok: false, refusal });

/** Carries out one command. Pure: it reads the state and returns a new one, or says why not. */
export function handleBattleCommand(state: BattleState, command: BattleCommand, context: BattleContext): BattleOutcome {
  switch (command.type) {
    case "place":
      return place(state, command, context);
    case "order":
      return order(state, command, context);
    case "setStats":
      return setStats(state, command, context);
    case "clearSide":
      return clearSide(state, command);
    case "bomb":
      return bomb(state, command, context);
  }
}

/** Sets a new fighter of the side's warband down at the open spot nearest to the one asked for. */
function place(state: BattleState, command: Extract<BattleCommand, { type: "place" }>, context: BattleContext): BattleOutcome {
  const side = state.sides.find((candidate) => candidate.id === command.sideId);
  if (!side) return refused({ code: "unknownSide", sideId: command.sideId });
  const type = context.warbandTypes.find((candidate) => candidate.id === side.warbandTypeId);
  const recruit = type?.recruits.find((candidate) => candidate.id === command.recruitId);
  if (!type || !recruit) return refused({ code: "unknownRecruit", recruitId: command.recruitId });
  const at = context.space.nearestOpen(command.at);
  if (!at) return refused({ code: "noRoom" });
  const fielded = state.fighters.filter((fighter) => fighter.sideId === side.id).length;
  const centre = centreOf({ x0: 0, z0: 0, x1: state.board.width, z1: state.board.depth });
  const fighter: BattleFighter = {
    id: `${side.id}-${state.nextSerial}`,
    sideId: side.id,
    name: type.namePool.length > 0 ? (type.namePool[fielded % type.namePool.length] as string) : recruit.name,
    recruitId: recruit.id,
    stats: recruit.stats,
    at,
    facing: { x: centre.x - at.x, z: centre.z - at.z },
    wounds: context.rules.wounds(recruit.stats),
    woundsLeft: context.rules.wounds(recruit.stats),
    order: HOLD,
    route: [],
    activity: "idle",
    recovery: 0,
  };
  return accepted({ ...state, fighters: [...state.fighters, fighter], nextSerial: state.nextSerial + 1 }, { type: "fighterPlaced", fighterId: fighter.id });
}

/** Gives one of the side's own standing fighters an order, finding its way at once for a move. */
function order(state: BattleState, command: Extract<BattleCommand, { type: "order" }>, context: BattleContext): BattleOutcome {
  const fighter = findBattleFighter(state, command.fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId: command.fighterId });
  if (fighter.sideId !== command.sideId) return refused({ code: "notYourFighter", fighterId: fighter.id });
  if (!isStanding(fighter)) return refused({ code: "fighterDown", fighterId: fighter.id });
  const given = command.order;
  let route: readonly Point[] = [];
  if (given.type === "attack") {
    const target = findBattleFighter(state, given.targetId);
    if (!target) return refused({ code: "unknownFighter", fighterId: given.targetId });
    if (target.sideId === fighter.sideId) return refused({ code: "notAnEnemy", fighterId: target.id });
    if (!isStanding(target)) return refused({ code: "fighterDown", fighterId: target.id });
  }
  if (given.type === "moveTo") {
    const found = context.space.route(fighter.at, given.to);
    if (!found) return refused({ code: "unreachable" });
    route = found;
  }
  return accepted(replaceBattleFighter(state, { ...fighter, order: given, route }), { type: "orderGiven", fighterId: fighter.id, order: given });
}

/** Gives one of the side's standing fighters other stats, keeping the wounds it has lost. */
function setStats(state: BattleState, command: Extract<BattleCommand, { type: "setStats" }>, context: BattleContext): BattleOutcome {
  const fighter = findBattleFighter(state, command.fighterId);
  if (!fighter) return refused({ code: "unknownFighter", fighterId: command.fighterId });
  if (fighter.sideId !== command.sideId) return refused({ code: "notYourFighter", fighterId: fighter.id });
  if (!isStanding(fighter)) return refused({ code: "fighterDown", fighterId: fighter.id });
  const wounds = context.rules.wounds(command.stats);
  const woundsLeft = Math.min(wounds, Math.max(1, fighter.woundsLeft + wounds - fighter.wounds));
  return accepted(replaceBattleFighter(state, { ...fighter, stats: command.stats, wounds, woundsLeft }), { type: "statsChanged", fighterId: fighter.id });
}

/** Takes every fighter of a side off the board. */
function clearSide(state: BattleState, command: Extract<BattleCommand, { type: "clearSide" }>): BattleOutcome {
  if (!state.sides.some((side) => side.id === command.sideId)) return refused({ code: "unknownSide", sideId: command.sideId });
  return accepted({ ...state, fighters: state.fighters.filter((fighter) => fighter.sideId !== command.sideId), winner: null }, { type: "sideCleared", sideId: command.sideId });
}

/** A bomb goes off: every standing fighter in its reach loses the wounds the rules say, and those left with none fall. */
function bomb(state: BattleState, command: Extract<BattleCommand, { type: "bomb" }>, context: BattleContext): BattleOutcome {
  const { at } = command;
  if (at.x < 0 || at.z < 0 || at.x > state.board.width || at.z > state.board.depth) return refused({ code: "offBoard" });
  const hit: string[] = [];
  const felled: string[] = [];
  const fighters = state.fighters.map((fighter): BattleFighter => {
    const wounds = isStanding(fighter) ? context.rules.blast(Math.hypot(fighter.at.x - at.x, fighter.at.z - at.z)) : 0;
    if (wounds <= 0) return fighter;
    hit.push(fighter.id);
    const woundsLeft = Math.max(0, fighter.woundsLeft - wounds);
    if (woundsLeft > 0) return { ...fighter, woundsLeft };
    felled.push(fighter.id);
    return { ...fighter, woundsLeft, activity: "down", order: HOLD, route: [] };
  });
  return accepted({ ...state, fighters }, { type: "bombed", at, hit }, ...felled.map((fighterId): BattleEvent => ({ type: "fighterDown", fighterId })));
}
