import type { FighterShown } from "../../../application/view/battle/battlePicture";
import type { Body } from "../../figures/body";
import { ARMS_FULL, CLIPS } from "../../figures/clips";
import { STANDING, STANDING_RATES } from "../../figures/standing";
import { STEPS_RATE } from "../../figures/stride";
import type { Fall } from "./falls";
import { FALLS } from "./falls";

/** The clip of a fighter whom a blow has just wounded, played while it does nothing else. */
export const REELING = CLIPS.reeling;
/** The clip of a fighter who has just shot with what must be loaded again, played while it does nothing else. */
export const LOADING = "reload";
/** Only these clips are baked: a body's model holds many more. */
export const PLAYED = new Set([...Object.values(CLIPS), ...FALLS, ...STANDING, REELING, LOADING, ...Object.values(ARMS_FULL)]);
/** Clips that play once from their start and then hold their last frame. */
export const PLAYED_ONCE = new Set<string>([...FALLS, REELING, LOADING, ARMS_FULL.reeling]);
/** Clips that take a fighter along its way. */
export const STEPPED = new Set<string>([CLIPS.walking, CLIPS.running, ARMS_FULL.walking, ARMS_FULL.running]);
/** Clips that somebody stays in for as long as they do that, over and over; the others who stand about breathe, and look round now and then. */
export const STAYED = new Set<string>([ARMS_FULL.idle, CLIPS.reading, CLIPS.readingAlong]);
export const RATES = new Map([...STANDING_RATES, ...[...STEPPED].map((clip) => [clip, STEPS_RATE] as const)]);

/** What a body does instead of what it never learned: one that can't run walks faster, and one that can't read stands there. */
const INSTEAD: ReadonlyMap<string, string> = new Map([[CLIPS.running, CLIPS.walking], [CLIPS.reading, CLIPS.idle], [CLIPS.readingAlong, CLIPS.idle]]);

/** The clip a body plays for what its fighter does, its arms full or not. */
export function clipFor({ activity }: FighterShown, fall: Fall | undefined, body: Body, armsFull = false): string {
  if (activity === "down") return fall?.clip ?? "";
  if (armsFull && activity !== "striking") return activity in ARMS_FULL ? ARMS_FULL[activity as keyof typeof ARMS_FULL] : ARMS_FULL.idle;
  const clip = CLIPS[activity];
  return body.clips.has(clip) ? clip : (INSTEAD.get(clip) ?? clip);
}
