import type { Effect } from "@babylonjs/core";
import type { Point } from "../../../../../domain/battle/point";
import type { Spot, Vector3 } from "../../../../space/vector3";
import { MOST_LAMPS } from "../pixelShaders";
import type { PixelGiven, Surroundings } from "./pixelTouch";

/** Feet that are kept clear of what is laid over the ground, at most: those nearest to where the camera aims. */
const MOST_FEET = 32;

/** Where in the world an art pixel lies: `placeOf`, by its depth. And `checker`, from 0 to 1, by which the edge of a step is broken. */
export const THROUGH_THE_EYE: PixelGiven = {
  uniforms: ["eye", "viewRight", "viewUp", "viewForward", "covers"],
  glsl: `
uniform vec3 eye, viewRight, viewUp, viewForward;
uniform vec2 covers;
vec3 placeOf(ivec2 p, float depth) {
  vec2 off = (vec2(p) + 0.5 - vec2(textureSize(art, 0)) * 0.5) * (covers.x + covers.y * depth);
  return eye + viewForward * depth + viewRight * off.x + viewUp * off.y;
}
float checker(ivec2 p) {
  int order[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(order[(p.x & 3) + (p.y & 3) * 4]) + 0.5) / 16.0;
}`,
  give(effect, { camera: { lines: { eye, right, up, forward, still, deeper } } }) {
    for (const [name, { x, y, z }] of [["eye", eye], ["viewRight", right], ["viewUp", up], ["viewForward", forward]] satisfies [string, Vector3][]) effect.setFloat3(name, x, y, z);
    effect.setFloat2("covers", still, deeper);
  },
};

/** The lamps that are lit: where each is and how far it reaches, and its tint (Oklab). */
export const LAMPS: PixelGiven = {
  uniforms: ["lampCount", "lamps", "lampTints"],
  glsl: `
uniform int lampCount;
uniform vec4 lamps[${MOST_LAMPS}];
uniform vec3 lampTints[${MOST_LAMPS}];`,
  give(effect, { light }) {
    light.giveLamps(effect);
  },
};

/** Where fighters stand, whose light at their feet says whose they are: `offFeet` is how far a place is from the nearest of them, in metres. */
export class FeetKeptClear implements PixelGiven {
  readonly uniforms = ["feetCount", "feet"];
  readonly glsl = `
uniform int feetCount;
uniform vec4 feet[${MOST_FEET}];
float offFeet(vec3 at) {
  float nearest = 99.0;
  for (int i = 0; i < ${MOST_FEET}; i++) {
    if (i >= feetCount) break;
    if (abs(at.y - feet[i].y) < 1.0) nearest = min(nearest, length(at.xz - feet[i].xz));
  }
  return nearest;
}`;
  private stand: readonly Spot[] = [];

  /** They stand here from now on. */
  follow(stand: readonly Spot[]): void {
    this.stand = stand;
  }

  give(effect: Effect, { camera: { target } }: Surroundings): void {
    const near = nearestTo(target, this.stand, MOST_FEET);
    effect.setInt("feetCount", near.length);
    effect.setArray4("feet", padded(near.flatMap(({ x, y, z }) => [x, y, z, 0]), MOST_FEET * 4));
  }
}

/** The nearest of these to a place, at most so many. */
export function nearestTo<Placed extends Point>(aim: Point, among: readonly Placed[], most: number): readonly Placed[] {
  if (among.length <= most) return among;
  const away = ({ x, z }: Point) => Math.hypot(x - aim.x, z - aim.z);
  return [...among].sort((one, other) => away(one) - away(other)).slice(0, most);
}

/** As many numbers as an array in a shader holds, the rest of them 0. */
export const padded = (floats: readonly number[], count: number): number[] => [...floats, ...Array.from({ length: count - floats.length }, () => 0)];
