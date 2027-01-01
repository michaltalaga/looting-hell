import type { Step } from "../steps";
import { wayTo } from "../steps";
import { afterTheirTurn, comingTo, havingBled, recovered, withAilment } from "./ailments";
import type { BattleFighter, BattleFighterId, SideId } from "./battleState";
import { facingMiddle, facingTo, findBattleFighter, replaceBattleFighter, wounded } from "./battleState";
import { facingBarrier } from "./barrier";
import { withOneOut } from "./comingOut";
import { notBattering, notStriking, turnedTo } from "./blow";
import { watchOf } from "./noticing";
import type { Find } from "./plunder";
import type { PermitDue } from "./permit";
import { withoutPermit } from "./permit";
import type { Point } from "./point";
import type { Prize } from "./prize";
import type { Place, Stop, TacticalEvent, TacticalFact } from "./tacticalEvents";
import type { Alarm, Deed, TacticalState } from "./tacticalState";
import { having } from "./tacticalState";

/** How long those who ask for a permit may take to come up, in seconds: whatever holds them up, they read it from where they are then. */
const COMES_UP_WITHIN = 12;
/** How long it is read for, in seconds: long enough to wonder what comes of it, and no longer. */
const IS_READ_FOR = 4;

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
      return sent(state, event);
    case "sighted":
      return { ...sent(state, { type: "sent", ways: event.ways, targetId: null }), sighted: [...(state.sighted ?? []), ...event.whom.flatMap((id) => watchOf(state, id))] };
    case "permitAsked":
      return permitAsked(state, event);
    case "permitHanded":
      return permitHanded(state, event);
    case "permitAccepted":
      return permitAccepted(state, event);
    case "cameThisFar":
      return placed(state, event.places);
    case "fightBegan":
      return { ...placed(aware(withEverybody(state, notBattering), event), event.places), phase: "fighting", hunts: {}, errands: {}, battering: [], spent: [], activation: null };
    case "joinedFight":
      return aware(state, event);
    case "heard":
      return { ...state, alarms: [...alarmsWithout(state, event.who), { who: event.who, from: event.from }] };
    case "lookedUp":
      return event.who.reduce((so, id) => withFighter(so, id, (fighter) => ({ ...fighter, facing: facingTo(fighter.at, event.from) })), state);
    case "foundNobody":
      return { ...state, alarms: alarmsWithout(state, event.who) };
    case "fightEnded":
      return { ...withEverybody(state, recovered), phase: "walking", spent: [], activation: null };
    case "roundStarted":
      return { ...withEverybody(state, comingTo), round: event.round, opener: event.sideId, sideToAct: event.sideId, spent: [], activation: null };
    case "activated":
      return activated(state, event);
    case "deactivated":
      return { ...state, activation: null };
    case "walked":
      return walked(state, event.fighterId, event.route, event.steps);
    case "stoppedShort":
      return stoppedShort(state, event.stops);
    case "doorOpened":
    case "doorClosed":
      return event.facing ? didSo(doorMoved(state, event), event.by, { type: "useDoor" }) : doorMoved(state, event);
    case "battered":
      return battered(state, event);
    case "cameOut":
      return withOneOut(state, event);
    case "brokenDown":
      return { ...state, battering: [] };
    case "prizeTaken":
      return withPrize(state, { carrierId: event.fighterId, on: undefined });
    case "prizeDropped":
      return withPrize(state, { carrierId: null, at: event.at });
    case "prizeCarriedOut":
      return withPrize(state, { carriedOut: true });
    case "findsSeen":
      return withFinds(state, (find) => (event.findIds.includes(find.id) ? { ...find, isKnown: true } : find));
    case "findTaken":
      return withFinds(state, (find) => (find.id === event.findId ? { ...find, carrierId: event.fighterId, isKnown: true } : find));
    case "findsDropped":
      return withFinds(didSo(state, event.fighterId, { type: "putDown" }), (find) => {
        const lies = event.laid.find(({ findId }) => findId === find.id);
        return lies ? { ...find, carrierId: null, at: lies.at } : find;
      });
    case "broughtHome":
      return withFinds(event.withPrize ? withPrize(state, { isHome: true }) : state, (find) => (event.findIds.includes(find.id) ? { ...find, isHome: true } : find));
    case "swung":
      return swung(state, event);
    case "struck":
      return withFighter(state, event.defenderId, (defender) => (event.wounds > 0 ? wounded(defender, event.wounds) : defender));
    case "strikeRolled":
      return state;
    case "ailed":
      return withFighter(state, event.fighterId, (fighter) => withAilment(fighter, event.ailment));
    case "hurt":
      return withFighter(state, event.fighterId, (fighter) => wounded(event.how === "bleeding" ? havingBled(fighter) : fighter, event.wounds));
    case "knockedBack":
      return withFighter(state, event.fighterId, (fighter) => ({ ...fighter, at: event.to, route: [], activity: "idle" }));
    case "loaded":
      return loaded(state, event);
    case "called":
      return didSo(withFighter(state, event.fighterId, (fighter) => ({ ...fighter, route: [], activity: "idle" })), event.fighterId, { type: "call", points: event.points ?? 0, trait: event.trait });
    case "endedByHand":
      return { ...state, injuries: event.injuries, battle: { ...state.battle, fighters: state.battle.fighters.map(notStriking) } };
    case "fighterDown":
      return down(state, event.fighterId, event.by);
    case "activationEnded":
      return { ...withFighter(state, event.fighterId, afterTheirTurn), spent: [...state.spent, event.fighterId], activation: null, sideToAct: event.next ?? state.sideToAct };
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

/** The battle with these gone their ways, on to this enemy or this door, if to either; who went for another before no longer does. */
function sent(state: TacticalState, { ways, targetId, errand, toBatter = false }: Extract<TacticalFact, { type: "sent" }>): TacticalState {
  const going = ways.map(({ fighterId }) => fighterId);
  const battering = [...(state.battering ?? []).filter((id) => !going.includes(id)), ...(toBatter ? going : [])];
  const bound: TacticalState = { ...state, hunts: goingFor(state.hunts, going, targetId), errands: goingFor(state.errands ?? {}, going, errand ?? null), ...(state.battle.barrier && { battering }) };
  return ways.reduce((gone, { fighterId, route }) => withFighter(gone, fighterId, (fighter) => arrived(fighter, route)), bound);
}

/** What stands in the way of a side with this one's blow landed on it. */
function battered(state: TacticalState, { fighterId, harm }: Extract<TacticalFact, { type: "battered" }>): TacticalState {
  const { battle } = state;
  const striker = findBattleFighter(battle, fighterId);
  const { barrier } = battle;
  if (!striker || !barrier) return state;
  return withFighter({ ...state, battle: { ...battle, barrier: { ...barrier, holdsStill: Math.max(0, barrier.holdsStill - harm), struckFrom: striker.at } } }, fighterId, (fighter) => facingBarrier(fighter, barrier));
}

/** These come up to whoever they are to have the permit from, who goes nowhere any more; nor does anybody else of theirs, after an enemy or to a door. */
function permitAsked(state: TacticalState, { cause: { by, whom }, who, ways }: Extract<TacticalFact, { type: "permitAsked" }>): TacticalState {
  const known = [...(state.sighted ?? []), ...who];
  return withPermit({ ...sent(state, { type: "sent", ways, targetId: null }), sighted: known, hunts: {}, errands: {}, battering: [] }, (permit) => ({ ...permit, shown: { by, to: whom, who, stage: "asked", left: COMES_UP_WITHIN } }));
}

/** The one who reads the permit and the one they have it from face each other, wherever they are by then, and so do those who read along. */
function permitHanded(state: TacticalState, { by, to }: Extract<TacticalFact, { type: "permitHanded" }>): TacticalState {
  const [reader, bearer] = [findBattleFighter(state.battle, by), findBattleFighter(state.battle, to)];
  const { shown } = state.permit ?? {};
  if (!reader || !bearer || !shown) return state;
  const stands = (fighter: BattleFighter): BattleFighter => ({ ...fighter, route: [], activity: "idle" });
  const turned = [bearer.id, ...shown.who].reduce((so, id) => withFighter(so, id, (fighter) => turnedTo(stands(fighter), id === bearer.id ? reader : bearer)), state);
  return withPermit(turned, (permit) => ({ ...permit, shown: { ...shown, by, stage: "read", left: IS_READ_FOR } }));
}

/** These have seen the permit, and go no round any more: they stay where they have stepped aside to. */
function permitAccepted(state: TacticalState, { who, ways }: Extract<TacticalFact, { type: "permitAccepted" }>): TacticalState {
  const { patrols } = state;
  const aside = sent(patrols ? { ...state, patrols: patrols.filter((patrol) => !patrol.who.some((id) => who.includes(id))) } : state, { type: "sent", ways, targetId: null });
  return withPermit(aside, ({ asking, letBy }) => ({ asking: asking.filter((id) => !who.includes(id)), letBy: [...letBy, ...who], shown: null }));
}

/** Who goes for what, once these go for this instead, or for nothing. */
function goingFor<What>(before: Readonly<Record<BattleFighterId, What>>, going: readonly BattleFighterId[], what: What | null): Readonly<Record<BattleFighterId, What>> {
  const others = Object.entries(before).filter(([id]) => !going.includes(id));
  return Object.fromEntries([...others, ...(what === null ? [] : going.map((id) => [id, what] as const))]);
}

/** The battle with this door open, or closed: whoever is on the way to have it so needn't any more. */
function doorMoved(state: TacticalState, { type, doorId, by, facing }: Extract<TacticalFact, { type: "doorOpened" | "doorClosed" }>): TacticalState {
  const opens = type === "doorOpened";
  const others = (state.battle.openDoors ?? []).filter((id) => id !== doorId);
  const errands = Object.fromEntries(Object.entries(state.errands ?? {}).filter(([, errand]) => errand.doorId !== doorId || errand.opens !== opens));
  const moved = { ...state, errands, battle: { ...state.battle, openDoors: opens ? [...others, doorId] : others } };
  return facing ? withFighter(moved, by, (fighter) => ({ ...fighter, facing })) : moved;
}

/** The battle with these standing where they are said to, on their way nowhere. */
function placed(state: TacticalState, places: readonly Place[]): TacticalState {
  return places.reduce((so, { fighterId, at, facing }) => withFighter(so, fighterId, (fighter) => ({ ...fighter, at, facing, route: [], activity: "idle" })), state);
}

/** What groups have heard, but for those these are of. */
function alarmsWithout({ alarms = [] }: TacticalState, ids: readonly BattleFighterId[]): readonly Alarm[] {
  return alarms.filter(({ who }) => !who.some((id) => ids.includes(id)));
}

/** The battle with these knowing of the other side, and turned to whoever it is they met. */
function aware(state: TacticalState, { cause, aware: ids }: Pick<Extract<TacticalFact, { type: "fightBegan" | "joinedFight" }>, "cause" | "aware">): TacticalState {
  const intruder = findBattleFighter(state.battle, cause.type === "noticed" ? cause.whom : cause.by);
  const known = withPermit({ ...state, unaware: state.unaware.filter((id) => !ids.includes(id)), alarms: alarmsWithout(state, ids) }, (permit) => withoutPermit(permit, ids));
  return intruder ? ids.reduce<TacticalState>((so, id) => withFighter(so, id, (fighter) => turnedTo(fighter, intruder)), known) : known;
}

/** The battle with this fighter acting. A free blow is nobody's turn, so it says itself whose side strikes it. */
function activated(state: TacticalState, { fighterId, isFree }: Extract<TacticalFact, { type: "activated" }>): TacticalState {
  const activation = { fighterId, did: [] };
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
  return didSo(withFighter(state, fighterId, (fighter) => arrived(fighter, route)), fighterId, { type: "walk", steps });
}

/** The battle with this done by the fighter acting; done by anybody else, it is no part of a turn. */
function didSo(state: TacticalState, fighterId: BattleFighterId, deed: Deed): TacticalState {
  const { activation } = state;
  return activation?.fighterId === fighterId ? { ...state, activation: having(activation, deed) } : state;
}

/** The battle with these where their walks ended, and the one acting with the steps left that they didn't take: with none taken, it was no walk. */
function stoppedShort(state: TacticalState, stops: readonly Stop[]): TacticalState {
  const { activation } = state;
  const spared = stops.find(({ fighterId }) => fighterId === activation?.fighterId)?.steps ?? 0;
  return placed(activation ? { ...state, activation: { ...activation, did: withStepsSpared(activation.did, spared) } } : state, stops);
}

/** What somebody did, their last walk shorter by these steps. */
function withStepsSpared(did: readonly Deed[], spared: number): readonly Deed[] {
  const last = did.findLastIndex(({ type }) => type === "walk");
  return did.flatMap((deed, at): readonly Deed[] => {
    if (at !== last || deed.type !== "walk") return [deed];
    return deed.steps > spared ? [{ ...deed, steps: deed.steps - spared }] : [];
  });
}

function swung(state: TacticalState, { attackerId, defenderId, weaponId, points = 0, trait, empties = false }: Extract<TacticalFact, { type: "swung" }>): TacticalState {
  const { battle } = state;
  const [attacker, defender] = [findBattleFighter(battle, attackerId), findBattleFighter(battle, defenderId)];
  const turned = attacker && defender ? { ...state, battle: replaceBattleFighter(replaceBattleFighter(battle, turnedTo(attacker, defender)), turnedTo(defender, attacker)) } : state;
  const shot = empties ? withFighter(turned, attackerId, (fighter) => ({ ...fighter, unloaded: [...(fighter.unloaded ?? []).filter((id) => id !== weaponId), weaponId] })) : turned;
  return didSo(shot, attackerId, { type: "strike", points, ...(trait !== undefined && { trait }) });
}

/** The battle with this one's weapon loaded again. Done with what was left of their turn it is no deed in it, as that is over. */
function loaded(state: TacticalState, { fighterId, weaponId, points }: Extract<TacticalFact, { type: "loaded" }>): TacticalState {
  const ready = withFighter(state, fighterId, (fighter) => loadedAgain(fighter, weaponId));
  return points === undefined ? ready : didSo(ready, fighterId, { type: "load", points });
}

/** The fighter with this weapon ready to shoot. */
function loadedAgain({ unloaded = [], ...fighter }: BattleFighter, weaponId: string): BattleFighter {
  const others = unloaded.filter((id) => id !== weaponId);
  return others.length > 0 ? { ...fighter, unloaded: others } : fighter;
}

/** One struck down has lost its last wound to the blow already; one who falls to nobody loses them all here. Felling one's own is nothing to be counted. */
function down(state: TacticalState, fighterId: BattleFighterId, by: BattleFighterId | null): TacticalState {
  const fallen = withFighter(state, fighterId, (fighter) => wounded(fighter, fighter.woundsLeft));
  const isFriend = by !== null && findBattleFighter(state.battle, by)?.sideId === findBattleFighter(state.battle, fighterId)?.sideId;
  return by === null || isFriend ? fallen : { ...fallen, takedowns: { ...state.takedowns, [by]: (state.takedowns[by] ?? 0) + 1 } };
}

function over(state: TacticalState, winner: SideId | null): TacticalState {
  return { ...state, phase: "over", activation: null, battle: { ...state.battle, winner } };
}

function withPermit(state: TacticalState, change: (permit: PermitDue) => PermitDue): TacticalState {
  return state.permit ? { ...state, permit: change(state.permit) } : state;
}

function withPrize(state: TacticalState, change: Partial<Prize>): TacticalState {
  const { prize } = state.battle;
  return prize ? { ...state, battle: { ...state.battle, prize: { ...prize, ...change } } } : state;
}

function withFinds(state: TacticalState, change: (find: Find) => Find): TacticalState {
  const { plunder } = state.battle;
  return plunder ? { ...state, battle: { ...state.battle, plunder: { ...plunder, finds: plunder.finds.map(change) } } } : state;
}

function withEverybody(state: TacticalState, change: (fighter: BattleFighter) => BattleFighter): TacticalState {
  return { ...state, battle: { ...state.battle, fighters: state.battle.fighters.map(change) } };
}

function withFighter(state: TacticalState, id: BattleFighterId, change: (fighter: BattleFighter) => BattleFighter): TacticalState {
  const fighter = findBattleFighter(state.battle, id);
  return fighter ? { ...state, battle: replaceBattleFighter(state.battle, change(fighter)) } : state;
}
