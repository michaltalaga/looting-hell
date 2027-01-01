import type { Placement } from "../../road/arrangeBand";
import type { GroundPoint, Standing } from "../../road/ground";
import { POSES } from "../../road/poses";
import type { Pose } from "../../road/poses";
import type { Stance } from "../performer";
import { Performer } from "../performer";
import type { Gait } from "../rooms";
import { upOn } from "../ladders";
import { standing } from "../walking";

/** Whoever is called elsewhere, or cut off, while they walk goes on as they were for so long, in seconds, while a way is looked for from where they will be then: worked out all at once, one from the gate of Hell to a bed would stop the picture. */
export const WALKS_ON = 0.5;

/** A way that whoever goes along it keeps to, such as a road. */
export interface Kept {
  readonly start: Standing;
  /** The places to pass on it from where somebody is, as far as where they leave it for where they are bound. */
  readonly past: (from: GroundPoint, bound: GroundPoint) => readonly GroundPoint[];
}

/** What somebody is to do elsewhere, and where; or how they are to go there and stand there then, on the very spot, whatever else is near it. */
export interface Errand extends Pick<Placement, "x" | "z" | "turn" | "doing" | "up" | "high" | "brings"> {
  readonly goes?: Gait;
  /** How many rounds of steps they take a second on their way there, who go as they usually do; as many as usual unless told otherwise. */
  readonly rounds?: number;
  /** Whether nobody waits for them there, as on a villager's round: whoever has something to do is sent first. */
  readonly atLeisure?: true;
}
/** Where somebody is to be, and how they are to go there. */
export type Bound = Placement & Pick<Errand, "goes" | "rounds" | "atLeisure">;

/** Somebody in the camp: where they belong, and how they get there. */
export interface Goer {
  readonly bound: Bound;
  readonly performer: Performer;
  /** Whether they still have to be sent there, and whether something has come to stand in the way they go meanwhile. */
  readonly waits: boolean;
  readonly isCutOff: boolean;
  /** When whoever will still meet somebody on the way they go looks for a better one: others may go otherwise by then. */
  readonly looksAgain: number;
  /** When they leave what they were at, when they are on their feet and walk, when they come to their place, and when they have come to rest there. */
  readonly rises: number;
  readonly setsOff: number;
  readonly arrives: number;
  readonly rests: number;
  /** The bed they got up from to go there. */
  readonly leaves: Standing | null;
  /** The way they come into the camp by; null for whoever is there already. */
  readonly comesBy: Kept | null;
  /** When they are first seen: only once they have set off, if nobody can see them where they come from. */
  readonly appears: number;
  /** How they are while they are lent out, such as to carry a stretcher; null for whoever is their own master. */
  readonly lent: (() => Stance | null) | null;
}

const poseIn = ({ doing, goes }: Pick<Bound, "doing" | "goes">): Pose => goes?.stands ?? POSES[doing];
/** How somebody is who is where they belong. */
export function inPlace(at: Bound): Stance {
  if (at.up) return upOn(at.up, at, poseIn(at));
  return at.high === undefined ? standing(at, poseIn(at)) : { ...standing(at, { ...poseIn(at), raised: at.high.over }), hangsOver: at.high.foot };
}

/** Somebody who is where they belong, and has been all along. */
export const atRest = (bound: Bound): Goer => ({ bound, performer: new Performer(inPlace(bound)), waits: false, isCutOff: false, looksAgain: Infinity, rises: -Infinity, setsOff: -Infinity, arrives: -Infinity, rests: -Infinity, leaves: null, comesBy: null, appears: -Infinity, lent: null });
/** Somebody who is here now, and has still to be sent to where they belong. */
export const comingFrom = (start: Standing, bound: Bound): Goer => ({ ...atRest(bound), performer: new Performer(standing(start)), waits: true });
/** Somebody who is to be sent off anew: they come into the camp only then, if they haven't yet. */
export const toBeSent = (goer: Goer, now: number): Goer => ({ ...goer, waits: true, appears: isYetToCome(goer, now) ? Infinity : goer.appears });
/** Somebody who is to be here from now on. */
export const rebound = (goer: Goer, bound: Bound, now: number): Goer => ({ ...(isAlike(goer.bound, bound) ? goer : toBeSent(goer, now)), bound });
/** Somebody who is still to be here, as the camp is laid out anew for others, or belongs elsewhere now: whoever was on their way there at leisure still is, so that nobody comes to wait for them. */
export const laidOutAnew = (goer: Goer, bound: Bound, now: number): Goer => rebound(goer, goer.bound.atLeisure && isAlike(goer.bound, bound) ? { ...bound, atLeisure: true } : bound, now);

const isAlike = (one: Bound, other: Bound): boolean => one.x === other.x && one.z === other.z && one.turn === other.turn && one.doing === other.doing && one.goes === other.goes;

/** Whether somebody goes somewhere now, or is about to: they do something else at every moment. */
export const isMoving = ({ arrives }: Goer, now: number): boolean => now < arrives;
/** Whether somebody walks somewhere now. */
export const isUnderWay = ({ setsOff, arrives }: Goer, now: number): boolean => setsOff < now && now < arrives;
/** Whether somebody comes to where they were going before they could turn off to anywhere else. */
export const isNearlyThere = (goer: Goer, now: number): boolean => isUnderWay(goer, now) && goer.arrives <= now + WALKS_ON;
/** Whether nobody can see somebody yet, as they have still to come into the camp. */
export const isYetToCome = ({ appears }: Goer, now: number): boolean => now < appears;
/** Whether somebody who was to go somewhere still is to go there, on their own. */
export const isSameErrand = (goer: Goer, now: Goer | undefined): boolean => now !== undefined && now.waits && !now.lent && now.performer === goer.performer && isAlike(now.bound, goer.bound);

/** How somebody is at this moment; null for whoever can't be seen. */
export function stanceNow(goer: Goer, now: number): Stance | null {
  if (goer.lent) return goer.lent();
  return isYetToCome(goer, now) ? null : goer.performer.at(now);
}

/** How somebody is who has yet to leave for their place, and, if they were called there before they had come to rest in another, how they will be in that: they may go on to it first. */
export function untilTheyLeave(goer: Goer, now: number): readonly Stance[] {
  const stance = stanceNow(goer, now);
  if (!stance) return [];
  return goer.waits && !goer.lent && now < goer.rests ? [stance, goer.performer.at(Infinity)] : [stance];
}
