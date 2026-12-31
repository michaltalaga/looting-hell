import type { Room } from "../../battle/room/room";
import { placesRound } from "../../camp/onFoot/placesRound";
import { endOf, standing, stays, walks } from "../../camp/onFoot/walking";
import type { Standing } from "../../camp/road/ground";
import type { Pose } from "../../camp/road/poses";
import type { Field } from "./field";
import { PACE } from "./field";

/** The ways one may stand from somebody to speak with them, in degrees from the way they face. */
const BEFORE = [0, 15, -15, 30, -30, 45, -45, 60, -60] as const;

/** Somebody, or somebody at something such as a desk, whom others come up to: who, and the room that takes. */
export interface ComeUpTo {
  readonly id: string;
  readonly room: Room;
}

/** Somebody of the band walks up to them, to stand before them where there is room for all that they do there (`poses`); says when they are there and where that is. */
export function comesUp(field: Field, id: string, to: ComeUpTo, poses: readonly Pose[], now: number): { readonly arrived: number; readonly stood: Standing } {
  const performer = field.performerOf(id);
  const from = Math.max(now, performer.freeAt);
  const place = placeBefore(field, id, to, poses, from);
  const gait = field.gaitOf(id);
  const there = field.steps(id, performer.at(from), place, PACE.usual, from);
  const arrived = performer.thereafter(from, walks(there, gait));
  const stood = endOf(there, place);
  performer.thereafter(arrived, stays(standing(stood, gait.stands), 0));
  return { arrived, stood };
}

function placeBefore(field: Field, id: string, to: ComeUpTo, poses: readonly Pose[], now: number): Standing {
  const at = field.spotOf(to.id);
  const about = [
    ...field.roomOfThings.map((room) => ({ room })),
    ...[...field.members.keys()].filter((other) => other !== to.id).map((other) => ({ of: other, room: field.roomNow(other, now) })),
  ];
  const room = field.rooms(id, [field.gaitOf(id).stands, ...poses]);
  const [[mine] = []] = placesRound({ room: to.room, middle: at, ways: BEFORE.map((way) => at.turn + way), about }, [{ id, from: field.spotOf(id), room }]);
  return mine?.place ?? at;
}
