import { placesRound } from "../../camp/onFoot/placesRound";
import { LADEN, roomThere, STANDS, STROLL } from "../../camp/onFoot/rooms";
import type { Room } from "../../battle/room/room";
import { endOf, standing, stays, walks } from "../../camp/onFoot/walking";
import type { Standing } from "../../camp/road/ground";
import type { Pose } from "../../camp/road/poses";
import { POSES } from "../../camp/road/poses";
import { emptiesPockets, HAND_OPENS, LASTS, refuses, talks } from "./acts";
import type { Field } from "./field";
import { PACE } from "./field";
import type { Throw } from "./member";

/** What the client was to have, on its way from somebody's arms into theirs, and when that begins. */
export interface Passed {
  readonly from: string;
  readonly at: number;
}

/** How it goes between the band and whoever had the mission done, moment by moment. */
export interface Deal {
  /** When the client answers. */
  readonly answers: number;
  /** When their hand opens over the chest. */
  readonly pays: readonly Throw[];
  readonly passes: Passed | null;
  readonly over: number;
}

/** How the client answers: what they do about it. */
export interface Answer {
  /** Whether what they asked for is done. */
  readonly isServed: boolean;
  /** Whether they have anything to pay with. */
  readonly pays: boolean;
  /** Who has what they asked for in their arms; null where there is nothing to give them. */
  readonly brings: string | null;
}

/** The ways one may stand from the client to speak with them, in degrees from the way they face. */
const BEFORE = [0, 15, -15, 30, -30, 45, -45, 60, -60] as const;
/** Whoever stands before the client is looked at for so long before anybody does anything, in seconds. */
const LOOKED_AT = 0.4;
/** How often the client's pockets are emptied to pay. */
const PAYS = 1;
/** The client's arms are out for so long before a thing is given over, that takes so long, and is looked at for so long after, in seconds. */
const PASSES = { heldOut: 0.45, takes: 0.6, seen: 0.7 } as const;
export const PASSING = PASSES.takes;
/** The client with their arms out for a thing, which is drawn on its own. */
const ARMS_OUT: Pose = { ...LADEN.stands, loaded: false };

/** Somebody of the band brings the client what they asked for, or word of it, and is paid, or isn't; they stay there until they are sent on. */
export function deal(field: Field, clientId: string, { isServed, pays, brings }: Answer, now: number): Deal {
  const client = field.performerOf(clientId);
  const at = field.spotOf(clientId);
  const speaker = brings ?? nearestTo(field, at, now);
  const spokenTo = speaker ? goesTo(field, speaker, clientId, now) : now;
  const answers = spokenTo + (speaker && !brings ? LASTS.talk : LOOKED_AT);
  if (!isServed) {
    return { answers, pays: [], passes: null, over: client.thereafter(answers, refuses(at), stays(standing(at), 0)) };
  }
  const times = pays ? PAYS : 0;
  const paid = client.thereafter(answers, ...Array.from({ length: times }, () => emptiesPockets(at)), stays(standing(at), 0));
  const throws = Array.from({ length: times }, (_, round) => HAND_OPENS.emptyPocket.map((opens) => ({ by: clientId, at: answers + round * LASTS.emptyPocket + opens }))).flat();
  if (!brings) return { answers, pays: throws, passes: null, over: paid };
  client.thereafter(paid, stays(standing(at, ARMS_OUT), 0));
  const passes = { from: brings, at: paid + PASSES.heldOut };
  const giver = field.performerOf(brings);
  const free = passes.at + PASSES.takes;
  giver.from(passes.at, stays({ ...giver.at(passes.at), pose: ARMS_OUT }, PASSES.takes), stays(standing(giver.at(passes.at)), 0));
  field.unburden(brings);
  return { answers, pays: throws, passes, over: free + PASSES.seen };
}

/** How the client stands once all is done: with what they asked for in their arms, if they have it. */
export const settledWith = (at: Standing, has: boolean) => standing(at, has ? ARMS_OUT : STROLL.stands);

/** Whoever of the band is the nearest and has their arms free, or else the nearest. */
function nearestTo(field: Field, at: Standing, now: number): string | null {
  const byWay = field.able.toSorted((a, b) => Number(field.isLaden(a)) - Number(field.isLaden(b)) || field.far(a, at, now) - field.far(b, at, now));
  return byWay[0] ?? null;
}

/** Somebody walks up to the client, and says what there is to say unless they have what the client wants in their arms; says when they stand there. */
function goesTo(field: Field, id: string, clientId: string, now: number): number {
  const performer = field.performerOf(id);
  const from = Math.max(now, performer.freeAt);
  const place = placeBefore(field, id, clientId, from);
  const gait = field.gaitOf(id);
  const there = field.steps(id, performer.at(from), place, PACE.usual, from);
  const arrived = performer.thereafter(from, walks(there, gait));
  const stood = endOf(there, place);
  performer.thereafter(arrived, field.isLaden(id) ? stays(standing(stood, gait.stands), 0) : talks(stood), stays(standing(stood, gait.stands), 0));
  return arrived;
}

function placeBefore(field: Field, id: string, clientId: string, now: number): Standing {
  const at = field.spotOf(clientId);
  const about = [
    ...field.roomOfThings.map((room) => ({ room })),
    ...[...field.members.keys()].filter((other) => other !== clientId).map((other) => ({ of: other, room: field.roomNow(other, now) })),
  ];
  const room = field.rooms(id, [field.gaitOf(id).stands, ...(field.isLaden(id) ? [] : [POSES.talk])]);
  const [[mine] = []] = placesRound({ room: roomOfClient(field, clientId), middle: at, ways: BEFORE.map((way) => at.turn + way), about }, [{ id, from: field.spotOf(id), room }]);
  return mine?.place ?? at;
}

/** The room the client takes, whatever they do there. */
export const roomOfClient = (field: Field, clientId: string): Room => roomThere(field.rooms(clientId, [...STANDS, POSES.refuse, ARMS_OUT]), field.spotOf(clientId));
