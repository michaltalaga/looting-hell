import type { FighterShown } from "../../../application/view/battle/battlePicture";
import type { Body } from "../../figures/body";
import { ARMS_FULL, CLIPS } from "../../figures/clips";
import { STANDING, STANDING_RATES } from "../../figures/standing";
import { STEPS_RATE } from "../../figures/stride";
import type { Fall } from "./falls";
import { FALLS } from "./falls";

/** The clip of a fighter whom a blow has just wounded, played while it does nothing else. */
export const REELING = "hit";
/** The clip of a fighter who has just shot with what must be loaded again, played while it does nothing else. */
export const LOADING = "reload";
/** Only these clips are baked: a body's model holds many more. */
export const PLAYED = new Set([...Object.values(CLIPS), ...FALLS, ...STANDING, REELING, LOADING, ...Object.values(ARMS_FULL)]);
/** Clips that play once from their start and then hold their last frame. */
export const PLAYED_ONCE = new Set<string>([...FALLS, REELING, LOADING, ARMS_FULL.reeling]);
/** Clips that take a fighter along its way. */
export const STEPPED = new Set<string>([CLIPS.walking, CLIPS.running, ARMS_FULL.walking, ARMS_FULL.running]);
export const RATES = new Map([...STANDING_RATES, ...[...STEPPED].map((clip) => [clip, STEPS_RATE] as const)]);

/** The clip a body plays for what its fighter does, its arms full or not: one that never learned to run walks faster. */
export function clipFor({ activity }: FighterShown, fall: Fall | undefined, body: Body, armsFull = false): string {
  if (activity === "down") return fall?.clip ?? "";
  if (armsFull && activity !== "striking") return ARMS_FULL[activity];
  const clip = CLIPS[activity];
  return clip === CLIPS.running && !body.clips.has(clip) ? CLIPS.walking : clip;
}
