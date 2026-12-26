import type { Placed } from "../../battle/babylon/footwork";
import { roomAt, sidesOf } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Act } from "./performer";
import type { Obstacle } from "./wayRound";
import { distanceTo } from "./wayRound";

/** How much room somebody takes in all of these poses taken together, by their id; without their forearms and hands where they are to touch something. */
export type Rooms = (id: string, poses: readonly Pose[], but?: "hands") => Room;

/** Between any two, and between somebody and a thing, this much is always left free, in metres. */
export const FREE = 0.05;
/** Somebody walking or doing something is looked at so often, in seconds, or so many times in a round of steps. */
const LOOKED_AT = 0.3;
/** What stands out of another by no more than this is gone round together with it, in metres. */
const SLIGHTLY = 0.04;
const STEPS = 8;

/** What somebody standing in their place shows, and somebody walking. */
export const STANDS: readonly Pose[] = [POSES.stand];
export const WALKS: readonly Pose[] = Array.from({ length: STEPS }, (_, step) => ({ ...POSES.stand, at: 0, over: [{ clip: "walk", at: step / STEPS, share: 1 }] }));

/** What somebody shows as they turn on the spot, what they hold left out: that goes round over whatever is lower. */
export const TURNS: readonly Pose[] = WALKS.map((pose) => ({ ...pose, holds: false }));

/** What somebody shows from the beginning of an act to its end. */
export const posesIn = ({ lasts, at }: Act): readonly Pose[] => Array.from({ length: Math.floor(lasts / LOOKED_AT) + 2 }, (_, look) => at(Math.min(lasts, look * LOOKED_AT)).pose);

/** The room somebody takes from the beginning of an act to its end, wherever it moves them. `room`: how much they take in a pose. */
export const roomDuring = ({ lasts, at }: Act, room: (pose: Pose) => Room): Room => Array.from({ length: Math.floor(lasts / LOOKED_AT) + 2 }, (_, look) => at(Math.min(lasts, look * LOOKED_AT))).flatMap((stance) => roomThere(room(stance.pose), stance));

/** Somebody's room where they stand, by the way things stand in the camp. */
export const roomThere = (room: Room, at: Standing): Room => roomAt(room, placed(at));

const placed = ({ x, z, turn }: Standing): Placed => ({ x, z, heading: ((180 - turn) * Math.PI) / 180 });

/** What is in the way of somebody who takes so much room as they walk: a line for each part of what takes this room, and how near to it their own middle may come, going by how far they reach to their sides. `more`: how much further off they keep than they must, in metres. */
export function inTheWayOf(walking: Room, taken: Room, more = 0): readonly Obstacle[] {
  const sides = sidesOf(walking);
  const all = taken.flatMap(({ band, from, to, reach }): readonly Obstacle[] => {
    const side = sides.get(band);
    return side === undefined ? [] : [{ from, to, clear: reach + side + FREE + more }];
  });
  // One that hardly stands out of another needs no going round of its own: the larger one is taken to be that much larger.
  return all.toSorted((one, other) => other.clear - one.clear).reduce<readonly Obstacle[]>((kept, obstacle) => {
    const outer = kept.find((other) => standsOut(obstacle, other) <= SLIGHTLY);
    return outer ? kept.map((other) => (other === outer ? { ...outer, clear: outer.clear + Math.max(0, standsOut(obstacle, outer)) } : other)) : [...kept, obstacle];
  }, []);
}

/** How far apart two of these people must stand for any of them to walk through between, in metres. */
export function passageFor(rooms: Rooms, ids: readonly string[]): number {
  const widest = (poses: readonly Pose[]) => Math.max(0, ...ids.flatMap((id) => [...sidesOf(rooms(id, poses)).values()]));
  return 2 * (widest(STANDS) + widest(WALKS) + 2 * FREE);
}

/** How much further out one obstacle keeps people than the other does, in metres. */
const standsOut = (obstacle: Obstacle, other: Obstacle): number => Math.max(distanceTo(other, obstacle.from), distanceTo(other, obstacle.to)) + obstacle.clear - other.clear;
