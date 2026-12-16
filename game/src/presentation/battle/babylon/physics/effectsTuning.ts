import type { LayerSizes } from "./bodyKit.ts";
import { HUMANOID_RAGDOLL } from "./humanoidRagdoll.ts";
import type { RagdollProfile } from "./ragdollProfile.ts";
import type { RestRule } from "./restWatch.ts";

/** The numbers that decide how remains fly, and how many the effects keep moving at once. */
export interface EffectsTuning {
  readonly profile: RagdollProfile;
  /** Ragdolls in the air at once, over all bodies: past this, the oldest is put to rest where it is. */
  readonly flyingRagdolls: number;
  /** Fighters in pieces in the air at once, over all bodies. */
  readonly flyingPieces: number;
  /** Remains lying still, per body and kind: past this, the oldest vanish. */
  readonly lying: number;
  readonly rest: RestRule;
  /** Remains put to rest in one physics step at most: taking bodies out costs time, so a big blast's remains land over a few steps. */
  readonly landingsPerStep: number;
  /** How fast a thrown fighter tumbles, in radians a second per metre a second of push. */
  readonly tumble: number;
  /** How far pieces scatter from the push's direction, as a share of the push's speed. */
  readonly scatter: number;
  /** How fast pieces spin at most, in radians a second. */
  readonly pieceSpin: number;
  /** Physics steps a rehearsal throw runs for, far below the board, while the battle loads. */
  readonly rehearsalSteps: number;
}

/** Budget from the physics research: about 2 ms of physics at the worst moment. */
const FLYING_RAGDOLLS = 20;
const FLYING_PIECES = 40;
const LYING = 200;
const STILL_SPEED = 0.15;
const STILL_FOR = 0.5;
const CALM_AFTER = 2.5;
const LONGEST_FLIGHT = 4;
const LANDINGS_PER_STEP = 4;
const TUMBLE = 0.6;
const SCATTER = 0.5;
const PIECE_SPIN = 12;
/** The engine compiles its code the first time it needs it: a first blast's step took 14 ms, the next 1 ms. */
const REHEARSAL_STEPS = 10;

export const STANDARD_TUNING: EffectsTuning = {
  profile: HUMANOID_RAGDOLL,
  flyingRagdolls: FLYING_RAGDOLLS,
  flyingPieces: FLYING_PIECES,
  lying: LYING,
  rest: { stillSpeed: STILL_SPEED, stillFor: STILL_FOR, calmAfter: CALM_AFTER, longest: LONGEST_FLIGHT },
  landingsPerStep: LANDINGS_PER_STEP,
  tumble: TUMBLE,
  scatter: SCATTER,
  pieceSpin: PIECE_SPIN,
  rehearsalSteps: REHEARSAL_STEPS,
};

/** The layer sizes one body needs under this tuning. */
export function layerSizes(tuning: EffectsTuning): LayerSizes {
  return { flyingRagdolls: tuning.flyingRagdolls, flyingPieces: tuning.flyingPieces, lying: tuning.lying };
}
