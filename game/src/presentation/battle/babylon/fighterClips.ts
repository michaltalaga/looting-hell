import type { Activity, BattleFighter } from "../../../domain/battle/battleState";
import type { BakedBody } from "./bakedBody";
import type { Fall } from "./falls";
import { FALLS } from "./falls";
import { STANDING, STANDING_RATES } from "./standing";
import { STEPS_RATE } from "./stride";

/** The clip each thing a fighter does plays; one who goes down has a fall picked for it. */
export const CLIPS: Readonly<Record<Exclude<Activity, "down">, string>> = { idle: "idle", walking: "walk", running: "run", striking: "attack" };
/** The clip of a fighter whom a blow has just wounded, played while it does nothing else. */
export const REELING = "hit";
/** The clip of a fighter who has just shot with what must be loaded again, played while it does nothing else. */
export const LOADING = "reload";
/** Only these clips are baked: a body's model holds many more. */
export const PLAYED = new Set([...Object.values(CLIPS), ...FALLS, ...STANDING, REELING, LOADING]);
/** Clips that play once from their start and then hold their last frame. */
export const PLAYED_ONCE = new Set([...FALLS, REELING, LOADING]);
/** Clips that take a fighter along its way. */
export const STEPPED = new Set([CLIPS.walking, CLIPS.running]);
export const RATES = new Map([...STANDING_RATES, ...[...STEPPED].map((clip) => [clip, STEPS_RATE] as const)]);

/** The clip a body plays for what its fighter does: one that never learned to run walks faster. */
export function clipFor({ activity }: BattleFighter, fall: Fall | undefined, body: BakedBody): string {
  if (activity === "down") return fall?.clip ?? "";
  const clip = CLIPS[activity];
  return clip === CLIPS.running && !body.clips.has(clip) ? CLIPS.walking : clip;
}
