import type { Board } from "../../../domain/battle/board";
import { facingTo } from "../../../domain/battle/battleState";
import { doorsOf } from "../../../domain/battle/doors";
import type { Footprint } from "../../../domain/battle/footprint";
import { areNearer, covers } from "../../../domain/battle/footprint";
import type { GridSpace, Walk } from "../../../domain/battle/ports/gridSpace";
import type { OpeningPlan, Post, Watch } from "../../../domain/battle/ports/openingPlan";
import type { Point } from "../../../domain/battle/point";
import { contains, metresBetween } from "../../../domain/battle/point";
import type { Prize } from "../../../domain/battle/prize";
import type { RandomSource } from "../../../domain/ports/randomSource";
import { pickFrom } from "../../../domain/ports/randomSource";
import { endsOf, floorUnder, isOnFloor, levelOf } from "../../../domain/battle/storeys";
import { cellsAt } from "../freeWalk/sharedSpots";

/** The most who keep watch together. */
const MOST_TOGETHER = 3;
/** How many cells from where the others come in anybody keeps watch, at least: further than any guard sees. */
const FROM_THE_ENTRANCE = 12;
/** The same as a share of the way to the furthest cell there is: the larger the ground, the longer the way before anybody is met. */
const SHARE_OF_THE_WAY = 1 / 3;
/** So many places are thrown for each group after the first, and the one furthest from the groups there already is taken. */
const PLACES_THROWN = 8;
/** How many stops the round of a group has, the one they begin at among them, and how many steps it is from one to the next, at least and at most. */
const STOPS = 3;
const LEG = { least: 6, most: 11 };
/** On how many cells round the middle of those who watch over it the prize may lie. */
const ROUND_THE_PRIZE = 19;
/** How near to the edge they came in over, in metres, somebody is out again. */
const OUT_AGAIN = 2;
/** How far to either side of the way in a guard may look, in radians, so that each has a back to be come at from. */
const LOOKS_ASIDE = (70 * Math.PI) / 180;

/**
 * The first side comes in along the south edge, in the strip the board's layout keeps free for it (with the nearest cells
 * added where that holds too few): row by row from the edge, each filled from its middle. The others keep watch in small groups,
 * anywhere further in, the groups well apart, looking more or less to where somebody would come from, and walk a round of a few
 * spots there. Where there are houses to go into, one group stays on a floor of one of them, looking to its door, or to where
 * stairs come out there. Nobody stands on stairs. What the first side has come for lies on that floor, or else where the group
 * furthest in begins its round: it is left alone while they are elsewhere.
 */
export const GUARDED_GROUND: OpeningPlan = {
  entrance(board: Board, space: GridSpace, fighters: number): readonly Point[] {
    const strip = board.deployment[0];
    if (!strip) return [];
    const middle = { x: (strip.x0 + strip.x1) / 2, z: (strip.z0 + strip.z1) / 2 };
    const inside = space.cells.filter((cell) => contains(strip, cell)).toSorted((one, other) => one.z - other.z || Math.abs(one.x - middle.x) - Math.abs(other.x - middle.x));
    const beyond = space.cells.filter((cell) => !contains(strip, cell)).toSorted((one, other) => metresBetween(one, middle) - metresBetween(other, middle));
    return [...inside, ...beyond].slice(0, fighters);
  },

  watches(board: Board, space: GridSpace, entrance: readonly Point[], guards: number, random: RandomSource): readonly Watch[] {
    const wayIn = entrance[0];
    if (!wayIn || guards === 0) return [];
    const within = reachableFrom(wayIn, space).map(({ to }) => to).filter((cell) => floorUnder(cell) !== null);
    const fromEntrance = new Map(within.map((cell) => [cell, Math.min(...entrance.map((other) => space.distance(cell, other)))]));
    const atLeast = Math.max(FROM_THE_ENTRANCE, SHARE_OF_THE_WAY * [...fromEntrance.values()].reduce((furthest, steps) => Math.max(furthest, steps), 0));
    const far = within.filter((cell) => (fromEntrance.get(cell) ?? 0) >= atLeast);
    // On ground too small for that, the furthest there is must do.
    const places = far.length >= guards ? far : within.slice(-guards);
    const taken: Point[] = [];
    const home = floorKept(board, places, random);
    const outside = places.filter((place) => !board.floors.some((floor) => covers(floor, place)));
    return groupsOf(guards).map((size, index) => {
      const house = index === 0 ? home : null;
      const middle = house ? pickFrom(random, house.cells) : apartFrom(taken, places, random);
      const cells = cellsAt(space, middle, size, (cell) => (house !== null && !isOnFloor(house.floor, cell)) || taken.some((other) => space.sameCell(other, cell)));
      taken.push(...cells);
      const watched = house ? wayOnto(board, house.floor, wayIn) : wayIn;
      const posts = cells.map((at): Post => ({ at, facing: turned(facingTo(at, watched), (random.next() * 2 - 1) * LOOKS_ASIDE) }));
      return { posts, round: house ? [middle] : roundFrom(middle, outside, space, random) };
    });
  },

  prize(board: Board, space: GridSpace, entrance: readonly Point[], watches: readonly Watch[], random: RandomSource): Pick<Prize, "at" | "wayOut"> | null {
    const [wayIn, strip] = [entrance[0], board.deployment[0]];
    if (!wayIn || !strip) return null;
    const homes = watches.flatMap(({ round: [home] }) => home ?? []).toSorted((one, other) => space.distance(other, wayIn) - space.distance(one, wayIn));
    const indoors = homes.map((home) => ({ home, floor: board.floors.find((floor) => isOnFloor(floor, home)) })).find(({ floor }) => floor);
    const home = indoors?.home ?? homes[0];
    if (!home) return null;
    const taken = [...entrance, ...watches.flatMap(({ posts, round }) => [...posts.map(({ at }) => at), ...round])];
    const near = cellsAt(space, home, ROUND_THE_PRIZE, (cell) => taken.some((other) => space.sameCell(other, cell)) || (indoors?.floor !== undefined && !isOnFloor(indoors.floor, cell)));
    const within = [wayIn, ...reachableFrom(wayIn, space).map(({ to }) => to)];
    const inAnyOrder = near.map((cell) => ({ cell, turn: random.next() })).toSorted((one, other) => one.turn - other.turn);
    const place = inAnyOrder.find(({ cell }) => cellsRound(cell, wayIn, space) === within.length - 1);
    return place ? { at: place.cell, wayOut: within.filter((cell) => contains(strip, cell) && cell.z - strip.z0 <= OUT_AGAIN) } : null;
  },
};

/** How many cells there are to walk on for somebody who goes round this one: fewer than all the others, and something there is in everybody's way. */
function cellsRound(cell: Point, from: Point, space: GridSpace): number {
  return space.reachable(from, Infinity, { occupied: (other) => space.sameCell(other, cell), stopsAt: () => false }).length + 1;
}

/** A round that begins at this spot, over others of these, each a short walk from all the rest; that spot alone where there is nowhere to go. */
function roundFrom(first: Point, places: readonly Point[], space: GridSpace, random: RandomSource): readonly Point[] {
  const stops = [first];
  let within = places;
  while (stops.length < STOPS) {
    const near = new Set(reachableFrom(stops.at(-1) as Point, space, LEG.most).filter(({ steps }) => steps >= LEG.least).map(({ to }) => nameOf(to)));
    within = within.filter((place) => near.has(nameOf(place)));
    if (within.length === 0) break;
    stops.push(pickFrom(random, within));
  }
  return stops;
}

/** Every cell somebody can walk to from here, in at most this many steps. */
function reachableFrom(from: Point, space: GridSpace, steps = Infinity): readonly Walk[] {
  return space.reachable(from, steps, { occupied: () => false, stopsAt: () => false });
}

/** A floor of a house that somebody keeps watch on, and the cells there. */
interface KeptFloor {
  readonly floor: Footprint;
  readonly cells: readonly Point[];
}

/** One of the floors of houses that have room for a group in these places, or null where none has. */
function floorKept({ floors }: Board, places: readonly Point[], random: RandomSource): KeptFloor | null {
  const kept = floors.map((floor) => ({ floor, cells: places.filter((place) => isOnFloor(floor, place)) })).filter(({ cells }) => cells.length >= MOST_TOGETHER);
  return kept.length > 0 ? pickFrom(random, kept) : null;
}

/** Where somebody from a spot outside comes onto a floor of a house: its nearest door, or on another storey than the one on the ground, where stairs come out on it. */
function wayOnto(board: Board, floor: Footprint, from: Point): Point {
  const level = levelOf(floor.at);
  const doors = doorsOf(board).filter(({ ground }) => areNearer(floor, ground, 0)).map(({ ground }) => ground.at);
  const landings = board.stairs.flatMap((stairs) => Object.values(endsOf(stairs))).filter((end) => levelOf(end) === level && covers(floor, end));
  return (level === 0 ? doors : landings).reduce<Point | null>((nearest, way) => (nearest && metresBetween(nearest, from) <= metresBetween(way, from) ? nearest : way), null) ?? from;
}

/** How many keep watch in each group, as even as they can be. */
function groupsOf(guards: number): readonly number[] {
  const groups = Math.ceil(guards / MOST_TOGETHER);
  return Array.from({ length: groups }, (_, index) => Math.floor((guards + index) / groups)).toReversed();
}

/** One of these places, thrown for, well away from those that are taken. */
function apartFrom(taken: readonly Point[], places: readonly Point[], random: RandomSource): Point {
  if (taken.length === 0) return pickFrom(random, places);
  const gap = (place: Point) => Math.min(...taken.map((other) => metresBetween(place, other)));
  return Array.from({ length: PLACES_THROWN }, () => pickFrom(random, places)).reduce((best, place) => (gap(place) > gap(best) ? place : best));
}

const nameOf = ({ x, z }: Point): string => `${x} ${z}`;

function turned({ x, z }: Point, by: number): Point {
  return { x: x * Math.cos(by) + z * Math.sin(by), z: z * Math.cos(by) - x * Math.sin(by) };
}
