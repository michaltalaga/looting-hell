import { apart, linesApart } from "../../battle/room/lines";
import { roundRoom } from "../../battle/room/room";
import { CEMETERY_GATE } from "../road/cemetery";
import type { GroundPoint, Standing } from "../road/ground";
import { besideOf, wayOf } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import { BRIDGE } from "../road/roadPlan";
import type { Bearers, Route } from "./carrying";
import { APART, FROM_ITS_MIDDLE, LIES } from "./carrying";
import { RoundedWay } from "./roundedWay";
import type { Obstacle } from "./wayRound";
import { distanceTo, waysRound } from "./wayRound";

// Where a stretcher is carried through the camp. It can't turn on the spot nor squeeze through, so its ways are wide, with bends for corners, and straight at their end.

/** The room the two with a stretcher take to either side of the line they go by, with a hand to spare. */
export const BY_STRETCHER = roundRoom(0.47, 1.8);
/** Two with a stretcher keep further from everything than somebody who walks alone, as round a bend it cuts the corner: by the first of these that has it touch nothing, in metres. */
const WIDER = [0.2, 0.35, 0.5, 0.65, 0.8] as const;
/** For more room they go so much further at most, in metres. */
const DETOUR = 3;
/** How often along a way it is looked at how near the stretcher comes to what stands there, in metres. */
const LOOKED_AT = 0.2;
/** They come out of the gate of Hell from this far before its fire, and leave the road this far past the bridge, in metres. */
const FROM_THE_FIRE = 1.5;
const PAST_THE_BRIDGE = 0.6;
/** How wide their bends are, in metres. */
const BEND = { cemetery: 2.1, bed: 1.8 } as const;
/** Before the cemetery's gate they may have to wait: the one in front this far out from its middle, both to the side of it that its open door leaves free, in metres. */
const AT_THE_GATE = { x: -0.3, out: 3.4, turn: 0 } as const;
/** They come up to a grave beside it, this far to its right, and then step aside over it, in metres. */
const BESIDE_GRAVE = 0.9;
/** How much of the way to a bed is straight before the one behind has come to their place, in metres. */
const STRAIGHT_TO_BED = 1.9;
/** So far before that they wait until those before them have left the beds, in metres. */
const BEFORE_BEDS = 4;

/** Where the two who are to carry somebody stand at the gate of Hell, before they set off. */
export function startOf(plan: RoadPlan): Bearers<Standing> {
  const way = new RoundedWay(downTheRoad(plan), 0);
  return { front: way.at(APART), rear: way.at(0) };
}

/** From the gate of Hell, through that of the cemetery and up to a grave, head first. Whoever has others waiting before them waits so much further from the cemetery's gate, in metres. */
export function wayToGrave(plan: RoadPlan, grave: GroundPoint, inTheWay: readonly Obstacle[], behind: number): Route {
  const gate = besideOf(CEMETERY_GATE, AT_THE_GATE);
  const lane = grave.x + BESIDE_GRAVE;
  const way = roomiest(plan, gate, inTheWay, [{ x: lane, z: gate.z }, { x: lane, z: grave.z + FROM_ITS_MIDDLE.front }], BEND.cemetery);
  return { way, from: APART, waitsAt: way.nearest(gate) - behind, aside: BESIDE_GRAVE, buries: true };
}

/** From the gate of Hell to where somebody's bed would be, head first from its foot. Whoever has others brought to their beds before them waits for that so far behind the first who waits, in metres; null for whoever needn't wait. */
export function wayToBed(plan: RoadPlan, bed: Standing, inTheWay: readonly Obstacle[], behind: number | null): Route {
  const feet = wayOf(bed.turn);
  const alongIt = (far: number): GroundPoint => ({ x: bed.x + feet.x * far, z: bed.z + feet.z * far });
  const foot = alongIt(FROM_ITS_MIDDLE.rear + STRAIGHT_TO_BED - LIES.aside);
  const way = roomiest(plan, foot, inTheWay, [alongIt(-FROM_ITS_MIDDLE.front - LIES.aside)], BEND.bed);
  return { way, from: APART, waitsAt: behind === null ? null : Math.max(APART, way.nearest(foot) - BEFORE_BEDS - behind), aside: 0, buries: false };
}

/** Down the road and over the bridge, then to a place round whatever is there, and on from it: the first way with room for the stretcher, or, where there is none, the one with the most. */
function roomiest(plan: RoadPlan, to: GroundPoint, inTheWay: readonly Obstacle[], on: readonly GroundPoint[], bend: number): RoundedWay {
  const { bridge } = plan;
  const leaves = { x: bridge.x, z: bridge.z - BRIDGE.long / 2 - PAST_THE_BRIDGE };
  const road = downTheRoad(plan).filter(({ z }) => z > leaves.z);
  const ways = waysRound(leaves, to, inTheWay);
  const wayWith = (wider: number) => {
    const way = new RoundedWay([...road, leaves, ...ways(wider), ...on], bend);
    return { way, room: roomOn(way, leaves, to, inTheWay) };
  };
  let best = wayWith(WIDER[0]);
  const longest = best.way.long + DETOUR;
  for (const wider of WIDER.slice(1)) {
    if (best.room >= 0) break;
    const other = wayWith(wider);
    if (other.room > best.room && other.way.long <= longest) best = other;
  }
  return best.way;
}

/** How much nearer to things a stretcher could be than it comes to any on its way between two places, in metres; less than 0 if it touches something. What stands close to where it goes may be as near as it is there. */
function roomOn(way: RoundedWay, from: GroundPoint, to: GroundPoint, inTheWay: readonly Obstacle[]): number {
  const [starts, ends] = [way.nearest(from), way.nearest(to)];
  const things = inTheWay.map((obstacle) => ({ obstacle, near: Math.min(obstacle.clear, distanceTo(obstacle, to)), long: apart(obstacle.from, obstacle.to) }));
  let least = Infinity;
  for (let look = 0; look <= Math.ceil((ends - starts) / LOOKED_AT); look += 1) {
    const along = Math.min(ends, starts + look * LOOKED_AT);
    const litter = { from: way.at(along), to: way.at(way.behind(along, APART)) };
    const wide = apart(litter.from, litter.to);
    // Most of what stands in a camp is so far off that this is seen from one end of it.
    for (const { obstacle, near, long } of things) if (apart(litter.from, obstacle.from) - wide - long - near < least) least = Math.min(least, linesApart(litter, obstacle) - near);
  }
  return least;
}

/** The road from the gate of Hell on. */
function downTheRoad({ road, throat }: RoadPlan): readonly GroundPoint[] {
  const from = { x: throat.x, z: throat.z - FROM_THE_FIRE };
  return [from, ...road.filter(({ z }) => z < from.z).toReversed()];
}
