import type { Room } from "../../battle/room/room";
import { roomAt, sidesOf } from "../../battle/room/room";
import { ARMS_FULL } from "../../figures/clips";
import type { Placed } from "../../figures/footwork";
import type { Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Act } from "./performer";
import type { Obstacle } from "./wayRound";

/** How much room somebody takes in all of these poses taken together, by their id; without their forearms and hands where they are to touch something. */
export type Rooms = (id: string, poses: readonly Pose[], but?: "hands") => Room;

/** Between any two, and between somebody and a thing, this much is always left free, in metres. */
export const FREE = 0.05;
/** Somebody walking or doing something is looked at so often, in seconds, or so many times in a round of steps. */
const LOOKED_AT = 0.3;
const STEPS = 8;

/** How somebody goes about: as they are when they stand still meanwhile, the move they walk with, and how many rounds of steps they take in a second. */
export interface Gait {
  readonly stands: Pose;
  readonly walk: string;
  readonly rounds: number;
}

/** How everybody goes about who carries nothing heavy. */
export const STROLL: Gait = { stands: POSES.stand, walk: "walk", rounds: 1.2 };

/** How everybody goes about with both arms round something. */
export const LADEN: Gait = { stands: { clip: ARMS_FULL.idle, holds: true, loaded: true, raised: 0 }, walk: ARMS_FULL.walking, rounds: 1 };

/** Whoever comes out of Hell with what isn't theirs takes this many times as many steps in the same time. */
const QUICKER = 1.25;
const briskly = (gait: Gait): Gait => ({ ...gait, rounds: gait.rounds * QUICKER });
/** The same two ways of going about for whoever doesn't dawdle. */
export const BRISK = { stroll: briskly(STROLL), laden: briskly(LADEN) } as const;

/** What somebody shows as they walk so. */
export const walksWith = ({ stands, walk }: Gait): readonly Pose[] => Array.from({ length: STEPS }, (_, step) => ({ ...stands, at: 0, over: [{ clip: walk, at: step / STEPS, share: 1 }] }));

/** What somebody standing in their place shows, and somebody walking. */
export const STANDS: readonly Pose[] = [STROLL.stands];
export const WALKS: readonly Pose[] = walksWith(STROLL);

/** What somebody shows as they turn on the spot, what they hold left out: that goes round over whatever is lower. */
export const TURNS: readonly Pose[] = WALKS.map((pose) => ({ ...pose, holds: false }));

/** What somebody shows from the beginning of an act to its end. */
export const posesIn = ({ lasts, at }: Act): readonly Pose[] => Array.from({ length: Math.floor(lasts / LOOKED_AT) + 2 }, (_, look) => at(Math.min(lasts, look * LOOKED_AT)).pose);

/** The room somebody takes from the beginning of an act to its end, wherever it moves them. `room`: how much they take in a pose. */
export const roomDuring = ({ lasts, at }: Act, room: (pose: Pose) => Room): Room => Array.from({ length: Math.floor(lasts / LOOKED_AT) + 2 }, (_, look) => at(Math.min(lasts, look * LOOKED_AT))).flatMap((stance) => roomThere(room(stance.pose), stance));

/** Somebody's room where they stand, by the way things stand in the camp. */
export const roomThere = (room: Room, at: Standing): Room => roomAt(room, placed(at));

/** Where somebody is placed who stands there, by the way things stand in the camp. */
export const placed = ({ x, z, turn }: Standing): Placed => ({ x, z, heading: ((180 - turn) * Math.PI) / 180 });

/** What is in the way of somebody who takes so much room as they walk: a line for each part of what takes this room, and how near to it their own middle may come, going by how far they reach to their sides. */
export function inTheWayOf(walking: Room, taken: Room): readonly Obstacle[] {
  const sides = sidesOf(walking);
  return taken.flatMap(({ band, from, to, reach }) => {
    const side = sides.get(band);
    return side === undefined ? [] : [{ from, to, clear: reach + side + FREE }];
  });
}

/** How far apart two of these people must stand for any of them to walk through between, in metres. */
export function passageFor(rooms: Rooms, ids: readonly string[]): number {
  const widest = (poses: readonly Pose[]) => Math.max(0, ...ids.flatMap((id) => [...sidesOf(rooms(id, poses)).values()]));
  return 2 * (widest(STANDS) + widest(WALKS) + 2 * FREE);
}

/** How far apart two must stand who are side by side, both turned to the viewer, for neither to touch the other as they come and go, in metres. */
export function sideBySide(rooms: Rooms, left: string, right: string): number {
  const [one, other] = [reachToThe(1, rooms, left), reachToThe(-1, rooms, right)];
  return FREE + Math.max(0, ...[...one].map(([band, reach]) => reach + (other.get(band) ?? 0)));
}

/** How far somebody turned to the viewer reaches to one side as the viewer sees it, 1 for the right and -1 for the left, in each band of height, standing or walking. */
function reachToThe(side: 1 | -1, rooms: Rooms, id: string): ReadonlyMap<number, number> {
  const taken = [STANDS, WALKS].flatMap((poses) => roomThere(rooms(id, poses), { x: 0, z: 0, turn: 0 }));
  return new Map([...Map.groupBy(taken, ({ band }) => band)].map(([band, slices]) => [band, Math.max(...slices.map(({ from, to, reach }) => Math.max(from.x * side, to.x * side) + reach))]));
}
