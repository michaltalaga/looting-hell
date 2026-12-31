import type { Activity } from "../../application/view/battle/battlePicture";

/** The clip of each thing a fighter does on its feet. */
export const CLIPS: Readonly<Record<Exclude<Activity, "down">, string>> = { idle: "idle", walking: "walk", running: "run", striking: "attack", reeling: "hit", reading: "read", readingAlong: "read-along" };
/** The clips of somebody who has both arms round something, in place of those above; `pipeline/handling/` makes them. They strike nobody meanwhile. */
export const ARMS_FULL = { idle: "carry", walking: "carry-walk", running: "carry-run", reeling: "carry-hit" } as const;
