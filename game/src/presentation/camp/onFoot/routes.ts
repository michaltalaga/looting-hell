import { apart, linesApart } from "../../battle/room/lines";
import { roundRoom } from "../../battle/room/room";
import { BESIDE_GRAVE } from "../road/cemetery";
import type { Graveyard } from "../road/graveyard";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf, wayOf } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import { BRIDGE, GATE_FOOT, onRoad } from "../road/roadPlan";
import type { Gone, Route } from "./carrying";
import type { Kept } from "./going/goer";
import { RoundedWay } from "./roundedWay";
import { BY_ROPES } from "./settingDown/byRopes";
import { ON_THE_GROUND } from "./settingDown/onTheGround";
import type { SettingDown } from "./settingDown/settingDown";
import type { Bearers } from "./stretcher";
import { APART, FROM_ITS_MIDDLE, LIES } from "./stretcher";
import type { Obstacle } from "./wayRound";
import { distanceTo, waysRound } from "./wayRound";

// Where those who come home from a battle go through the camp. A stretcher can't turn on the spot nor squeeze through, so its ways are wide, with bends for corners, and straight at their end.

/** The room the two with a stretcher take to either side of the line they go by, with a hand to spare, in metres. */
const TO_EITHER_SIDE = 0.47;
export const BY_STRETCHER = roundRoom(TO_EITHER_SIDE, 1.8);
/** While it stands somewhere, it is no wider between the two than its poles are apart, and no higher than whoever lies on it, so that a hand may reach over them: half its width, in metres (`pipeline/camp/sick.py`). */
const HALF_AS_WIDE = 0.33;
export const BETWEEN_BEARERS = roundRoom(HALF_AS_WIDE, 1);
/** Two with a stretcher keep further from everything than somebody who walks alone, as round a bend it cuts the corner: by the first of these that has it touch nothing, in metres. */
const WIDER = [0.2, 0.35, 0.5, 0.65, 0.8] as const;
/** For more room they go so much further at most, in metres. */
const DETOUR = 3;
/** How often along a way it is looked at how near the stretcher comes to what stands there, in metres. */
const LOOKED_AT = 0.2;
/** They come out of the gate of Hell from this far before its fire, in metres. */
const FROM_THE_FIRE = 1.5;
/** Those who set off with a stretcher, or take another way from where they have stopped, go straight on for so far first, in metres. */
const STRAIGHT_ON = 1.2;
/** How wide their bends are, in metres. */
const BEND = { cemetery: 2.1, bed: 1.8 } as const;
/** How much of the way to a bed is straight before the one behind has come to their place, in metres: or more of it, where they would have to turn too sharply just before. */
const STRAIGHT_TO_BED = [1.9, 2.5, 3.1, 3.7] as const;
/** The one behind goes no more than so many times as fast as the one in front round any bend: where one doubles back they would be flung round it. A way that has them do so counts as one that touches something, by so much for each time as fast, in metres: better than walking right into a thing, worse than any that is clear, and the worse the further they are flung. */
const FLUNG = { times: 4, costs: 0.01 } as const;
/** So far before that they wait until those before them have left the beds, in metres. */
const BEFORE_BEDS = 4;
/** Those who are carried go down the road this far behind each other, and wait as far behind each other, in metres. */
export const BEHIND = APART + 3.4;
/** Nobody waits with a stretcher on the bridge, nor so near to its ends that others can't get on or off it past them, in metres. */
const OFF_THE_BRIDGE = 1.2;

/** Those who come home on foot go in two files, so far to the sides of the road's middle, which is left to whoever leads them, and pass a place on it every so often, in metres. */
const FILES = [0.55, -0.55] as const;
const PASSED = 2;

/** Whoever is new to the camp comes up the road from so far before the middle of it, out of the picture, in metres. */
const FROM_DOWN_THE_ROAD = 14;

/**
 * Whoever is to be fetched lies on a stretcher at the gate of Hell, on the level ground before its mouth and just in it: so
 * far to a side of the road's middle, which leaves room for those who walk down it, and so far up from the gate's foot, in
 * metres. The first to go lies furthest down, so that nobody is in the way of those before them.
 */
const LIE = [{ x: 2, up: 0.1 }, { x: -2, up: 0.1 }, { x: 3.1, up: 0.1 }, { x: -3.1, up: 0.1 }, { x: 2, up: 3.75 }, { x: -2, up: 3.75 }] as const;
/** From beside the road they are on it so much further down, in metres. */
const ONTO_THE_ROAD = 5;

/** Where the two stand who set off with a stretcher, each at their end, and whether it stands on the ground until they take it up. */
export interface Start extends Bearers<Standing> {
  readonly isOnGround: boolean;
}

/** From where a stretcher goes: its start, that before the gate's fire unless told otherwise, or where it has come to since. */
export interface From {
  readonly start?: Start;
  readonly gone?: Gone | undefined;
}

/** The way from the gate of Hell for somebody who walks home, by how manieth they are: down the road, and off it once they are at the camp or beside where they belong. */
export function wayHome(plan: RoadPlan, nth: number): Kept {
  const way = new RoundedWay(downToTheCamp(plan, startOf(plan)), 0);
  const file = nth === 0 ? 0 : (FILES[nth % FILES.length] as number);
  const at = (along: number) => {
    const middle = way.at(along);
    return { ...besideOf(middle, { x: file, out: 0, turn: 0 }), turn: middle.turn };
  };
  return {
    start: at(0),
    past: (from, bound) => {
      const [start, end] = [way.nearest(from), way.nearest(bound)];
      return Array.from({ length: Math.max(0, Math.ceil((end - start) / PASSED)) }, (_, index) => at(Math.min(end, start + (index + 1) * PASSED)));
    },
  };
}

/** The way for somebody new up to the camp, by how manieth they are: from down the road, where nobody sees them yet. */
export function wayUp(plan: RoadPlan, nth: number): Kept {
  const from = { ...onRoad(plan.road, plan.gathers.z - FROM_DOWN_THE_ROAD - nth * BEHIND), turn: 180 };
  return { start: from, past: () => [] };
}

/** Where those come from who carry somebody out of the gate of Hell. */
export function startOf(plan: RoadPlan): Start {
  const way = new RoundedWay(downTheRoad(plan), 0);
  return { front: way.at(APART), rear: way.at(0), isOnGround: false };
}

/** So many can lie at the gate of Hell in sight. */
export const LIE_IN_SIGHT = LIE.length;

/** Where somebody lies who is to be fetched from the gate of Hell, by how manieth there they are: whoever finds no room in sight lies by its fire. */
export function fetchedFrom(plan: RoadPlan, nth: number): Start {
  const place = LIE[nth];
  if (!place) return { ...startOf(plan), isOnGround: true };
  const [front, rear] = [0, APART].map((behind) => ({ x: plan.gate.x + place.x, z: GATE_FOOT + place.up + behind, turn: 0 })) as [Standing, Standing];
  return { front, rear, isOnGround: true };
}

/** From the gate of Hell to where the dead lie and up to a grave, by its number, head first. They wait where they turn in to the graves, behind so many others. */
export function wayToGrave(plan: RoadPlan, grave: number, inTheWay: readonly Obstacle[], others: number, { start = startOf(plan), gone }: From = {}, setDown: SettingDown = BY_ROPES): Route {
  const { graveyard, road, levelFrom } = plan;
  const [turnsIn, ...inside] = upToTheGrave(graveyard, grave);
  const offTheRoad = graveyard.offTheRoadAt(grave);
  const way = roomiest(downToTheCamp(plan, start, offTheRoad === null ? undefined : onRoad(road, offTheRoad)), [turnsIn], inTheWay, inside, BEND.cemetery, gone);
  return { way, levelFrom, from: APART, waitsAt: waitingIn(way, plan, way.nearest(turnsIn), others), aside: BESIDE_GRAVE - setDown.beside, setDown, takesUp: start.isOnGround };
}

/** The corners of the last of the way to a grave: where one turns in, in front of the graves, and beside this one. */
export function upToTheGrave(graveyard: Graveyard, grave: number): readonly [turnsIn: GroundPoint, front: GroundPoint, beside: GroundPoint] {
  const [turnsIn, { x, z }] = [graveyard.turnsIn(grave), graveyard.graveOf(grave)];
  const lane = x + BESIDE_GRAVE;
  return [turnsIn, { x: lane, z: turnsIn.z }, { x: lane, z: z + FROM_ITS_MIDDLE.front }];
}

/** From the gate of Hell to where somebody's bed would be, head first from its foot. Whoever has others brought to their beds before them waits for that, behind so many others; null for whoever needn't wait. */
export function wayToBed(plan: RoadPlan, bed: Standing, inTheWay: readonly Obstacle[], others: number | null, { start = startOf(plan), gone }: From = {}): Route {
  const feet = wayOf(bed.turn);
  const alongIt = (far: number): GroundPoint => ({ x: bed.x + feet.x * far, z: bed.z + feet.z * far });
  const feetOf = STRAIGHT_TO_BED.map((straight) => alongIt(FROM_ITS_MIDDLE.rear + straight - LIES.aside));
  const foot = feetOf[0] as GroundPoint;
  const way = roomiest(downToTheCamp(plan, start), feetOf, inTheWay, [alongIt(-FROM_ITS_MIDDLE.front - LIES.aside)], BEND.bed, gone);
  return { way, levelFrom: plan.levelFrom, from: APART, waitsAt: others === null ? null : waitingIn(way, plan, way.nearest(foot) - BEFORE_BEDS, others), aside: 0, setDown: ON_THE_GROUND, takesUp: start.isOnGround };
}

/** How far along their way somebody waits who has so many `others` waiting before them, the first of whom waits as far as this: one behind the other, and none on the bridge, as it is the only way over the stream and there is no room beside a stretcher for everybody. */
function waitingIn(way: RoundedWay, { bridge, leaves }: RoadPlan, first: number, others: number): number {
  const [on, off] = [1, -1].map((end) => way.nearest({ x: bridge.x, z: bridge.z + end * (BRIDGE.long / 2 + OFF_THE_BRIDGE) })) as [number, number];
  const isOnTheWay = leaves.z < bridge.z;
  const clearOfIt = (along: number) => (isOnTheWay && along > on && along - APART < off ? on : along);
  const waits = Array.from({ length: others }).reduce<number>((along) => clearOfIt(along - BEHIND), clearOfIt(first));
  return Math.max(APART, waits);
}

/**
 * Down the `road`, then to one of these places round whatever is there, and on from it: the first way with
 * room for the stretcher, or, where there is none, the one with the most. Those who have come some of the way keep to it while
 * there is room on the rest, and turn off it from where they are once something has come to stand there.
 */
function roomiest(road: readonly GroundPoint[], places: readonly GroundPoint[], inTheWay: readonly Obstacle[], on: readonly GroundPoint[], bend: number, gone?: Gone): RoundedWay {
  const [usual] = places as readonly [GroundPoint];
  const isOnRoad = !gone || gone.along < gone.way.nearest(road.at(-1) as GroundPoint);
  const leaves = isOnRoad ? (road.at(-1) as GroundPoint) : gone.way.at(gone.along + STRAIGHT_ON);
  const measured = (way: RoundedWay): Measured => {
    const starts = isOnRoad ? way.nearest(leaves) : gone.along;
    const room = roomOn(way, starts, usual, inTheWay);
    const times = flungOn(way, starts);
    return { way, room: times > FLUNG.times ? Math.min(0, room) - FLUNG.costs * times : room };
  };
  const before = gone && measured(gone.way);
  if (before && (before.room >= 0 || gone.along + STRAIGHT_ON >= gone.way.nearest(usual))) return gone.way;
  const waysTo = (to: GroundPoint) => {
    const ways = waysRound(leaves, to, inTheWay);
    return (wider: number) => {
      const past = [...ways(wider), ...(to === usual ? [] : [usual]), ...on];
      if (!gone) return measured(new RoundedWay([...road, ...past], bend));
      const ahead = isOnRoad ? road.filter((corner) => gone.way.nearest(corner) > gone.along) : [leaves];
      return measured(gone.way.turnedOff(gone.along, [...ahead, ...past], bend));
    };
  };
  let best: Measured | null = before ?? null;
  let longest = Infinity;
  for (const to of places) {
    const wayWith = waysTo(to);
    for (const wider of WIDER) {
      const other = wayWith(wider);
      if (!best) longest = other.way.long + DETOUR;
      if (!best || (other.room > best.room && other.way.long <= longest)) best = other;
      if (best.room >= 0) return best.way;
    }
  }
  return (best as Measured).way;
}

/** A way, and how much room a stretcher has on it. */
interface Measured {
  readonly way: RoundedWay;
  readonly room: number;
}

/** How many times as fast as the one in front the one behind goes round the sharpest bend of a way, from so far along it on. */
function flungOn(way: RoundedWay, starts: number): number {
  const behind = Array.from({ length: Math.ceil((way.long - starts) / LOOKED_AT) + 1 }, (_, look) => way.trailing(Math.min(way.long, starts + look * LOOKED_AT), APART));
  return Math.max(...behind.slice(1).map((at, before) => apart(at, behind[before] as GroundPoint))) / LOOKED_AT;
}

/** How much nearer to things a stretcher could be than it comes to any on its way from so far along to a place, in metres; less than 0 if it touches something. What stands close to where it goes may be as near as it is there. */
function roomOn(way: RoundedWay, starts: number, to: GroundPoint, inTheWay: readonly Obstacle[]): number {
  const ends = way.nearest(to);
  const things = inTheWay.map((obstacle) => ({ obstacle, near: Math.min(obstacle.clear, distanceTo(obstacle, to)), long: apart(obstacle.from, obstacle.to) }));
  let least = Infinity;
  for (let look = 0; look <= Math.ceil((ends - starts) / LOOKED_AT); look += 1) {
    const along = Math.min(ends, starts + look * LOOKED_AT);
    const litter = { from: way.at(along), to: way.trailing(along, APART) };
    const wide = apart(litter.from, litter.to);
    // Most of what stands in a camp is so far off that this is seen from one end of it.
    for (const { obstacle, near, long } of things) if (apart(litter.from, obstacle.from) - wide - long - near < least) least = Math.min(least, linesApart(litter, obstacle) - near);
  }
  return least;
}

/** From where a stretcher sets off onto the road and down it to where one leaves it. */
function downToTheCamp(plan: RoadPlan, { front, rear }: Start, leaves: GroundPoint = plan.leaves): readonly GroundPoint[] {
  const isPast = ({ z }: GroundPoint) => z < front.z - ONTO_THE_ROAD && z > leaves.z;
  return [rear, besideOf(front, { x: 0, out: STRAIGHT_ON, turn: 0 }), ...downTheRoad(plan).filter(isPast), leaves];
}

/** The road from the gate of Hell on. */
function downTheRoad({ road, throat }: RoadPlan): readonly GroundPoint[] {
  const from = { x: throat.x, z: throat.z - FROM_THE_FIRE };
  return [from, ...road.filter(({ z }) => z < from.z).toReversed()];
}
