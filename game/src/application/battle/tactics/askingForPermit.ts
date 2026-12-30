import { applyTacticalEvents } from "../../../domain/battle/applyTacticalEvent";
import type { BattleFighter } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { watchOf } from "../../../domain/battle/noticing";
import type { PermitShown } from "../../../domain/battle/permit";
import type { Point } from "../../../domain/battle/point";
import { metresBetween } from "../../../domain/battle/point";
import type { FightCause } from "../../../domain/battle/tacticalEvents";
import type { TacticalState } from "../../../domain/battle/tacticalState";
import { settingOut } from "./settingOut";
import type { TacticalContext } from "./tacticalCommands";
import type { TacticalStep } from "./turns";

/** How near those who ask for a permit come to whoever they have it from, in metres: at arm's length for the largest of them. */
const COMES_UP_TO = { least: 1.8, most: 3 };
/** How far to the side of the way on they step to let somebody pass, and how far from where they stood at most, in metres. */
const STEPS_ASIDE = { least: 1.8, most: 5 };

/** Those who go by the band's permit have noticed one of it, and come up to ask for it; all of the band stop, each on a cell near where they are. */
export function asking(state: TacticalState, cause: FightCause, { walk }: Pick<TacticalContext, "walk">): TacticalStep {
  const { battle, permit } = state;
  const who = watchOf(state, cause.by).filter((id) => permit?.asking.includes(id));
  const bearer = findBattleFighter(battle, cause.whom) as BattleFighter;
  const stopping = battle.fighters.filter(({ sideId, route }) => sideId === bearer.sideId && route.length > 0).map(({ id }) => id);
  const isBeside = (cell: Point) => isWithin(metresBetween(cell, bearer.at), COMES_UP_TO);
  const ways = walk.waysWhere(battle, [...who, ...stopping], ({ id }, cell) => !who.includes(id) || isBeside(cell));
  return settingOut(state, { type: "permitAsked", cause, who, ways });
}

/** What comes next of the permit that is being asked for or read, if its moment has come: it is handed over once all of them stand there, and once it is read they step aside. */
export function readingOn(state: TacticalState, { walk }: Pick<TacticalContext, "walk">): TacticalStep | null {
  const shown = state.permit?.shown;
  if (!shown) return null;
  const { battle } = state;
  const bearer = findBattleFighter(battle, shown.to) as BattleFighter;
  const readers = battle.fighters.filter(({ id }) => shown.who.includes(id));
  if (shown.stage === "asked") {
    if (shown.left > 0 && [bearer, ...readers].some(({ route }) => route.length > 0)) return null;
    const [nearest] = readers.filter(isStanding).toSorted((one, other) => metresBetween(one.at, bearer.at) - metresBetween(other.at, bearer.at));
    const events = [{ type: "permitHanded", by: nearest?.id ?? shown.by, to: bearer.id }] as const;
    return { state: applyTacticalEvents(state, events), events };
  }
  if (shown.left > 0) return null;
  const isAside = ({ at }: BattleFighter, cell: Point) => besideTheWay(cell, bearer.at, at) >= STEPS_ASIDE.least && metresBetween(at, cell) <= STEPS_ASIDE.most;
  return settingOut(state, { type: "permitAccepted", by: shown.by, who: shown.who, ways: walk.waysWhere(battle, shown.who, isAside) });
}

/** The same battle these seconds later, for the permit alone. */
export function readFor(state: TacticalState, seconds: number): TacticalState {
  const { permit } = state;
  return permit?.shown ? { ...state, permit: { ...permit, shown: { ...permit.shown, left: permit.shown.left - seconds } } } : state;
}

/** Whether somebody is one of those who come up to ask for the permit shown. */
export const comesUp = ({ who }: PermitShown, { id }: Pick<BattleFighter, "id">): boolean => who.includes(id);

const isWithin = (metres: number, { least, most }: { readonly least: number; readonly most: number }): boolean => metres >= least && metres <= most;

/** How far a spot is from the straight way on that leads from here past whoever stands there, in metres. */
function besideTheWay(spot: Point, from: Point, past: Point): number {
  const [x, z] = [past.x - from.x, past.z - from.z];
  const length = Math.hypot(x, z);
  return length === 0 ? metresBetween(spot, from) : Math.abs((spot.x - from.x) * z - (spot.z - from.z) * x) / length;
}
