import type { JsonObject } from "../../../editor/json.ts";

/** How a fighter differs in shape from the kit's base body: how much taller, and how much wider round each bone. */
export interface KitBuild {
  readonly height: number;
  readonly girth: Readonly<Record<string, number>>;
}

/** A body's sliders run from 0 to 100, 50 being the base body's own. */
const MIDDLE = 50;
const MAX_SLIDER = 100;
/** How much taller or shorter the tallest and the shortest are than the base body. */
const HEIGHT_SPAN = 0.1;
/** Past this age a body stoops and shrinks, by up to this much at the oldest. */
const OLD_AGE = 70;
const OLD_SHRINK = 0.04;
/** How much wider the heaviest (and narrower the lightest) body is round its belly. */
const WEIGHT_SPAN = 0.3;
/** How much thicker the most muscular arms are. */
const MUSCLE_SPAN = 0.12;
/** How much wider the widest shoulders make the chest. */
const SHOULDER_SPAN = 0.1;

/** How much of the belly's widening each bone's part takes: fat sits on the belly and hips most, less on the limbs. */
const WEIGHT_SHARE: Readonly<Record<string, number>> = {
  pelvis: 1,
  spine_01: 1,
  spine_02: 0.9,
  spine_03: 0.6,
  neck_01: 0.3,
  thigh_l: 0.7,
  thigh_r: 0.7,
  calf_l: 0.3,
  calf_r: 0.3,
  upperarm_l: 0.5,
  upperarm_r: 0.5,
  lowerarm_l: 0.3,
  lowerarm_r: 0.3,
};
/** How much of the arms' thickening each bone's part takes. */
const MUSCLE_SHARE: Readonly<Record<string, number>> = { upperarm_l: 1, upperarm_r: 1, lowerarm_l: 0.7, lowerarm_r: 0.7, thigh_l: 0.5, thigh_r: 0.5, spine_03: 0.3 };
const SHOULDER_SHARE: Readonly<Record<string, number>> = { spine_03: 1, spine_02: 0.4 };
const DECIMALS = 1000;

const slider = (body: JsonObject, key: string, rest: number): number => (typeof body[key] === "number" ? body[key] : rest);
const round = (value: number) => Math.round(value * DECIMALS) / DECIMALS;

/**
 * A fighter's build, read from the sliders of its body (as MPFB bodies have them): taller or shorter by its
 * height, shrunk by great age, wider by its weight, thicker in the arms by its muscle, broader by its shoulders.
 * The same sliders that shaped an MPFB body shape a kit's, so a fighter type keeps its build whoever makes it.
 */
export function kitBuild(body: JsonObject): KitBuild {
  const spread = (key: string) => (slider(body, key, MIDDLE) - MIDDLE) / MIDDLE;
  const age = Math.min(Math.max((slider(body, "age", MIDDLE) - OLD_AGE) / (MAX_SLIDER - OLD_AGE), 0), 1);
  const height = (1 + spread("height") * HEIGHT_SPAN) * (1 - age * OLD_SHRINK);
  const girth: Record<string, number> = {};
  const widen = (shares: Readonly<Record<string, number>>, amount: number) => {
    for (const [bone, share] of Object.entries(shares)) girth[bone] = (girth[bone] ?? 1) + share * amount;
  };
  widen(WEIGHT_SHARE, spread("weight") * WEIGHT_SPAN);
  widen(MUSCLE_SHARE, spread("muscle") * MUSCLE_SPAN);
  widen(SHOULDER_SHARE, (slider(body, "shoulders", 0) / MAX_SLIDER) * SHOULDER_SPAN);
  return { height: round(height), girth: Object.fromEntries(Object.entries(girth).map(([bone, factor]) => [bone, round(factor)])) };
}

/** Which of the kit's base bodies a body is: its woman-to-man slider's nearer end. */
export function kitFigureOf(body: JsonObject): "female" | "male" {
  return slider(body, "gender", MIDDLE) < MIDDLE ? "female" : "male";
}
