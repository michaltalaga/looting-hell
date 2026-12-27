import { within } from "../../../domain/shares";
import { fractionOf } from "../fraction";
import type { ClipRows } from "./bakedBody";

/** What somebody standing about breathes in, over and over. */
const BREATHING = "idle";
/** What they do now and then between breaths. Each starts and ends as `BREATHING` does, so one follows the other without a jump. */
const NOW_AND_THEN = ["idle-shift", "idle-look"] as const;
/** Every clip of standing about; a model may lack all but the first. */
export const STANDING: readonly string[] = [BREATHING, ...NOW_AND_THEN];
/** Rows a second of those, about half of what the rest get: nothing in them is quick, they are long, and each row takes time to make ready. */
export const STANDING_RATES: ReadonlyMap<string, number> = new Map(STANDING.map((clip) => [clip, 16]));
/** How many times as fast as it was made somebody goes through a clip, at the slowest and at the fastest, so that two who breathe together soon don't. */
const PACES = { from: 0.88, to: 1.12 } as const;
/** What a name is turned into its pace by, so that this has nothing to do with the moment it begins at. */
const ROOT_OF_TWO = 0x6a09e667;

/** Clips that somebody goes through one after another, again and again. */
export type Round = readonly ClipRows[];

/** What a body does while it stands about: it breathes, and between that does each other thing it can. One that never learned to breathe does the first thing it can do. */
export function standingRound(clips: ReadonlyMap<string, ClipRows>): Round {
  const breathing = clips.get(BREATHING) ?? clips.values().next().value;
  if (!breathing) return [];
  const others = NOW_AND_THEN.flatMap((name) => clips.get(name) ?? []);
  return others.length === 0 ? [breathing] : others.flatMap((other) => [breathing, other]);
}

/** The row shown this many seconds into a round. */
export function roundRow(round: Round, seconds: number): number {
  return Math.floor(roundAt(round, seconds));
}

/** Where in its body's animation a round is after this many seconds, to a fraction of a row: for one held between two rows. */
export function roundAt(round: Round, seconds: number): number {
  let left = seconds % roundLasts(round);
  for (const clip of round) {
    if (left < lasts(clip)) return clip.start + left * clip.rate;
    left -= lasts(clip);
  }
  return round.at(-1)?.end ?? 0;
}

/** The same for one held still this share of the way through a round's first clip. */
export function heldAt([clip]: Round, share: number): number {
  return clip ? clip.start + within(share) * (clip.end - clip.start) : 0;
}

/** How long a round takes, in seconds. */
export function roundLasts(round: Round): number {
  return round.reduce((sum, clip) => sum + lasts(clip), 0);
}

/** How many times as fast as it was made this fighter goes through what it does, always the same. */
export function paceOf(id: string): number {
  return PACES.from + (PACES.to - PACES.from) * fractionOf(id, ROOT_OF_TWO);
}

/** A clip's last row is its first again. */
function lasts({ start, end, rate }: ClipRows): number {
  return (end - start) / rate;
}
