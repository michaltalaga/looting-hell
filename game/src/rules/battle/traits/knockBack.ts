import type { BattleFighter } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import { losing } from "../../../domain/battle/losing";
import type { BlowSituation, TraitKind } from "../../../domain/battle/ports/traitKind";
import type { Point } from "../../../domain/battle/point";
import { atHeight, heightOf, metresAcross, metresFromWay } from "../../../domain/battle/point";
import type { TacticalFact } from "../../../domain/battle/tacticalEvents";
import { placesOfThings } from "../../../domain/battle/thingsLying";
import { numberOf } from "../../../domain/battle/trait";

/** How far off the straight way somebody may end, in metres, as cells lie where they lie: small ones, and hexes. */
const ASIDE = { seamless: 0.35, hexes: 0.75 };
/** Whoever ends this many metres short was stopped by something. */
const SHORT = 0.45;
/** Somebody whose middle is this near to the way is run into. */
const RUN_INTO = 0.9;
/** How far apart, in metres, the spots are that are looked at for a wall. */
const LOOK = 0.1;

/**
 * A blow that sends whoever it hits so many `metres` straight back. Where a wall or somebody stops them short, that is a `crash`
 * for so many wounds, and whoever they were sent into has as many. The edge of the field stops them and hurts nobody.
 */
export const knockBack: TraitKind = {
  id: "knock-back",
  numbers: ["metres", "crash"],
  onHit(trait, blow) {
    const { attacker, defender } = blow;
    const { to, into } = sentBack(blow, numberOf(trait, "metres"));
    if (!to && into === undefined) return [];
    const crash = numberOf(trait, "crash");
    const hurt = [defender, ...(typeof into === "object" ? [into] : [])].flatMap((one): readonly TacticalFact[] => (into === undefined ? [] : losing(one, crash, attacker.id, "crashed")));
    return [{ type: "knockedBack", fighterId: defender.id, by: attacker.id, to: to ?? defender.at, ...(into !== undefined && { into: into === "something" ? null : into.id }) }, ...hurt];
  },
};

interface SentBack {
  /** Where they come to stand; null where they don't get anywhere. */
  readonly to: Point | null;
  /** What stopped them short, if anything did that hurts. */
  readonly into?: BattleFighter | "something";
}

function sentBack({ battle, attacker, defender, space }: BlowSituation, metres: number): SentBack {
  const apart = metresAcross(attacker.at, defender.at);
  if (apart === 0) return { to: null };
  const [x, z] = [(defender.at.x - attacker.at.x) / apart, (defender.at.z - attacker.at.z) / apart];
  const beyond = (way: number): Point => atHeight({ x: defender.at.x + x * way, z: defender.at.z + z * way }, heightOf(defender.at));
  const along = (at: Point) => (at.x - defender.at.x) * x + (at.z - defender.at.z) * z;
  const aside = (at: Point) => Math.abs((at.x - defender.at.x) * z - (at.z - defender.at.z) * x);
  const wholeWay = space.isSeamless ? metres : Math.max(1, Math.floor(metres / space.metresAStep)) * space.metresAStep;
  const mayStray = space.isSeamless ? ASIDE.seamless : ASIDE.hexes;

  const others = battle.fighters.filter((other) => other.id !== defender.id && isStanding(other));
  const [isCrowded, isLaidOn] = [space.crowding(others.map(({ at }) => at)), space.lyingAt(placesOfThings(battle))];
  const ends = space
    .reachable(defender.at, wholeWay / space.metresAStep, { occupied: (cell) => isCrowded(cell) || isLaidOn(cell), stopsAt: () => false })
    .map(({ to }) => to)
    // A closed door stops nobody who walks, but somebody thrown at it.
    .filter((to) => along(to) > 0 && aside(to) <= mayStray && space.canSee(defender.at, to))
    .toSorted((one, other) => along(other) - along(one) || aside(one) - aside(other));
  const to = ends[0] ?? null;
  const gone = to ? along(to) : 0;
  if (gone >= wholeWay - SHORT) return { to };

  const end = beyond(wholeWay);
  const inTheWay = others.filter((other) => other.id !== attacker.id && along(other.at) > 0 && Math.abs(heightOf(other.at) - heightOf(defender.at)) < 1 && metresFromWay(other.at, defender.at, end) < RUN_INTO);
  const [nearest] = inTheWay.toSorted((one, other) => along(one.at) - along(other.at));
  if (nearest) return { to, into: nearest };
  for (let way = gone + LOOK; way <= wholeWay; way += LOOK) {
    const cell = space.cellAt(beyond(way));
    if (!cell) return { to };
    if (!space.isOpen(cell) || !space.canSee(defender.at, cell)) return { to, into: "something" };
  }
  return { to };
}
