import { fractionOf } from "../../battle/fraction";
import type { Room } from "../../battle/room/room";
import { roomThere } from "../../camp/onFoot/rooms";
import { standing, stays } from "../../camp/onFoot/walking";
import { POSES } from "../../camp/road/poses";
import { AT_DESK, looksUp, looksUpLaden, refuses, STAMP_FALLS, STAMPS, stamps } from "./acts";
import { comesUp } from "./comingUp";
import type { Field } from "./field";
import type { Thing } from "./member";

/** How it goes at the desk of Hell's customs: when they ask, when the answer is stamped, and when that has been looked at. */
export interface Declaration {
  readonly asked: number;
  readonly stamped: number;
  readonly over: number;
}

/** They ask as whoever leads comes up to them, who then stands before the desk for so long before they say no; once they have, all look at the sky for so long before it is stamped, which is looked at for so long, in seconds. */
const HEARD = 0.7;
const SILENCE = 1.9;
const LOOKED_AT = 1.6;
/** The others begin to look at the sky once the answer has begun, each at a moment of their own within so long, in seconds. */
const LOOK_AWAY = { after: 0.5, within: 0.7 } as const;

/** Hell's customs: who sits there, and at what, if at anything. */
export interface Customs {
  readonly officer: string;
  readonly desk: Thing | null;
}

/** Whoever speaks for the band walks up to the desk and says no; everybody on their feet looks at the sky, whatever they have in their arms, until the stamp comes down. `asking`: how long the question takes, in seconds. */
export function declare(field: Field, customs: Customs, asking: number, now: number): Declaration {
  const officerId = customs.officer;
  const speaker = speaksFor(field, officerId, now);
  if (speaker === null) return { asked: now, stamped: now, over: now };
  // Nobody shakes their head over what they have in their arms: they don't even answer.
  const isLaden = field.isLaden(speaker);
  const { arrived, stood } = comesUp(field, speaker, { id: officerId, room: roomOfCustoms(field, customs) }, isLaden ? [] : [POSES.refuse], now);
  const asked = Math.max(now, arrived + HEARD - asking);
  const answers = Math.max(arrived + HEARD, asked + asking);
  const answered = isLaden ? answers : field.performerOf(speaker).thereafter(answers, refuses(stood));
  looksAway(field, speaker, answered);
  for (const id of field.able) if (id !== speaker) looksAway(field, id, answers + LOOK_AWAY.after + LOOK_AWAY.within * fractionOf(id));
  const officer = field.performerOf(officerId);
  const raised = Math.max(now, answered + SILENCE - STAMP_FALLS);
  officer.thereafter(raised, stamps(field.spotOf(officerId)), stays(field.atHome(officerId), 0));
  const stamped = raised + STAMP_FALLS;
  return { asked, stamped, over: stamped + LOOKED_AT };
}

/** The room that the desk and whoever sits at it take, whatever they do there. */
export const roomOfCustoms = (field: Field, { officer, desk }: Customs): Room => [...roomThere(field.rooms(officer, [AT_DESK, STAMPS]), field.spotOf(officer)), ...(desk?.room() ?? [])];

/** Whoever leads, if they can walk and have their arms free, or else whoever is the nearest of those who do, or of all; null where nobody is on their feet. */
function speaksFor(field: Field, officerId: string, now: number): string | null {
  const at = field.spotOf(officerId);
  const leads = (id: string) => field.members.get(id)?.leads === true;
  const byWay = field.able.toSorted((a, b) => Number(field.isLaden(a)) - Number(field.isLaden(b)) || Number(leads(b)) - Number(leads(a)) || field.far(a, at, now) - field.far(b, at, now));
  return byWay[0] ?? null;
}

/** Finds something to look at up there, once they stand where they are to stand. */
function looksAway(field: Field, id: string, from: number): void {
  const performer = field.performerOf(id);
  const since = Math.max(from, performer.freeAt);
  const at = performer.at(since);
  performer.thereafter(since, field.isLaden(id) ? looksUpLaden(at) : looksUp(at), stays(standing(at, field.gaitOf(id).stands), 0));
}
