import type { Step } from "../steps";
import { wayTo } from "../steps";
import type { BattleFighter, BattleFighterId, SideId } from "./battleState";
import { facingMiddle, facingTo, findBattleFighter, replaceBattleFighter, wounded } from "./battleState";
import { notStriking, turnedTo } from "./blow";
import type { Point } from "./point";
import type { Place, TacticalEvent, TacticalFact, Way } from "./tacticalEvents";
import type { TacticalState } from "./tacticalState";

/**
 * The battle once something has happened in it, all of it played out: whoever walked has arrived, and no blow is on its
 * way. It asks no rules and rolls no dice: the event holds what came of them.
 */
export function applyTacticalEvent(state: TacticalState, event: TacticalFact): TacticalState {
  switch (event.type) {
    case "battleOpened":
      return event.battle;
    case "deployed":
      return deployed(state, event.fighterId, event.at);
    case "battleStarted":
      return { ...state, phase: "fighting" };
    case "sent":
      return sent(state, event.ways, event.targetId);
    case "cameThisFar":
      return placed(state, event.places);
    case "fightBegan":
      return { ...placed(aware(state, event), event.places), phase: "fighting", hunts: {}, spent: [], activation: null };
    case "joinedFight":
      return aware(state, event);
    case "fightEnded":
      return { ...state, phase: "walking", spent: [], activation: null };
    case "roundStarted":
      return { ...state, round: event.round, opener: event.sideId, sideToAct: event.sideId, spent: [], activation: null };
    case "activated":
      return activated(state, event);
    case "walked":
      return walked(state, event.fighterId, event.route, event.steps);
    case "swung":
      return swung(state, event.attackerId, event.defenderId);
    case "struck":
      return withFighter(state, event.defenderId, (defender) => (event.wounds > 0 ? wounded(defender, event.wounds) : defender));
    case "strikeRolled":
      return state;
    case "endedByHand":
      return { ...state, injuries: event.injuries, battle: { ...state.battle, fighters: state.battle.fighters.map(notStriking) } };
    case "fighterDown":
      return down(state, event.fighterId, event.by);
    case "activationEnded":
      return { ...state, spent: [...state.spent, event.fighterId], activation: null, sideToAct: event.next ?? state.sideToAct };
    case "retreated":
      return over({ ...state, retreated: event.sideId }, null);
    case "battleWon":
      return over(state, event.sideId);
  }
}

/** The battle once all of these have happened in it, in order. */
export function applyTacticalEvents(state: TacticalState, events: readonly TacticalFact[]): TacticalState {
  return events.reduce(applyTacticalEvent, state);
}

/** Everything that happened in a battle on the way to one of its steps, from its opening on, without what was gone back from. */
export function battleCourse(steps: readonly Step<TacticalEvent>[], number: number): readonly TacticalFact[] {
  return wayTo(steps, number, "battleOpened").flatMap(({ events }) => events as readonly TacticalFact[]);
}

/** How a battle stood after one of its steps, made again from what happened in it. */
export function battleAfter(steps: readonly Step<TacticalEvent>[], number: number): TacticalState {
  const [opened, ...since] = battleCourse(steps, number);
  if (opened?.type !== "battleOpened") throw new Error("The battle's steps don't begin with how it stood");
  return applyTacticalEvents(opened.battle, since);
}

/** The battle with these gone their ways, on to this enemy, if to anybody; who went for somebody else before no longer does. */
function sent(state: TacticalState, ways: readonly Way[], targetId: BattleFighterId | null): TacticalState {
  const going = new Set(ways.map(({ fighterId }) => fighterId));
  const others = Object.entries(state.hunts).filter(([id]) => !going.has(id));
  const hunts = Object.fromEntries([...others, ...(targetId === null ? [] : [...going].map((id) => [id, targetId] as const))]);
  return ways.reduce((gone, { fighterId, route }) => withFighter(gone, fighterId, (fighter) => arrived(fighter, route)), { ...state, hunts });
}

/** The battle with these standing where they are said to, on their way nowhere. */
function placed(state: TacticalState, places: readonly Place[]): TacticalState {
  return places.reduce((so, { fighterId, at, facing }) => withFighter(so, fighterId, (fighter) => ({ ...fighter, at, facing, route: [], activity: "idle" })), state);
}

/** The battle with these knowing of the other side, and turned to whoever it is they met. */
function aware(state: TacticalState, { cause, aware: ids }: Pick<Extract<TacticalFact, { type: "fightBegan" | "joinedFight" }>, "cause" | "aware">): TacticalState {
  const intruder = findBattleFighter(state.battle, cause.type === "noticed" ? cause.whom : cause.by);
  const known = { ...state, unaware: state.unaware.filter((id) => !ids.includes(id)) };
  return intruder ? ids.reduce<TacticalState>((so, id) => withFighter(so, id, (fighter) => turnedTo(fighter, intruder)), known) : known;
}

/** The battle with this fighter acting. A free blow is nobody's turn, so it says itself whose side strikes it. */
function activated(state: TacticalState, { fighterId, isFree }: Extract<TacticalFact, { type: "activated" }>): TacticalState {
  const activation = { fighterId, walked: 0, struck: false };
  if (!isFree) return { ...state, activation };
  return { ...state, activation: { ...activation, isFree }, sideToAct: findBattleFighter(state.battle, fighterId)?.sideId ?? state.sideToAct };
}

/** The fighter at the end of a way, facing as they came. */
function arrived(fighter: BattleFighter, route: readonly Point[]): BattleFighter {
  const [from, to] = [fighter.at, ...route].slice(-2);
  return from && to ? { ...fighter, at: to, facing: facingTo(from, to), route: [], activity: "idle" } : { ...fighter, route: [], activity: "idle" };
}

/** Only in saved games: one set down by hand before the battle. */
function deployed(state: TacticalState, fighterId: BattleFighterId, at: Point): TacticalState {
  const { reserve = [] } = state;
  const fighter = reserve.find((one) => one.id === fighterId) ?? findBattleFighter(state.battle, fighterId);
  if (!fighter) return state;
  const others = state.battle.fighters.filter((other) => other.id !== fighterId);
  return { ...state, reserve: reserve.filter((one) => one.id !== fighterId), battle: { ...state.battle, fighters: [...others, { ...fighter, at, facing: facingMiddle(state.battle.board, at) }] } };
}

function walked(state: TacticalState, fighterId: BattleFighterId, route: readonly Point[], steps: number): TacticalState {
  const { activation } = state;
  const there = withFighter(state, fighterId, (fighter) => arrived(fighter, route));
  return activation ? { ...there, activation: { ...activation, walked: activation.walked + steps } } : there;
}

function swung(state: TacticalState, attackerId: BattleFighterId, defenderId: BattleFighterId): TacticalState {
  const { activation, battle } = state;
  const [attacker, defender] = [findBattleFighter(battle, attackerId), findBattleFighter(battle, defenderId)];
  const turned = attacker && defender ? { ...state, battle: replaceBattleFighter(replaceBattleFighter(battle, turnedTo(attacker, defender)), turnedTo(defender, attacker)) } : state;
  return activation ? { ...turned, activation: { ...activation, struck: true } } : turned;
}

/** One struck down has lost its last wound to the blow already; one who falls to nobody loses them all here. */
function down(state: TacticalState, fighterId: BattleFighterId, by: BattleFighterId | null): TacticalState {
  const fallen = withFighter(state, fighterId, (fighter) => wounded(fighter, fighter.woundsLeft));
  return by === null ? fallen : { ...fallen, takedowns: { ...state.takedowns, [by]: (state.takedowns[by] ?? 0) + 1 } };
}

function over(state: TacticalState, winner: SideId | null): TacticalState {
  return { ...state, phase: "over", activation: null, battle: { ...state.battle, winner } };
}

function withFighter(state: TacticalState, id: BattleFighterId, change: (fighter: BattleFighter) => BattleFighter): TacticalState {
  const fighter = findBattleFighter(state.battle, id);
  return fighter ? { ...state, battle: replaceBattleFighter(state.battle, change(fighter)) } : state;
}
