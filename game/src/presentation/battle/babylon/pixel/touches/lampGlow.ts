import type { Effect } from "@babylonjs/core";
import { NEAREST } from "../pixelLens";
import { tintOf } from "../pixelLight";
import { KIND, MOST_LAMPS } from "../pixelShaders";
import type { PixelTouch, Surroundings } from "./pixelTouch";
import { padded, THROUGH_THE_EYE } from "./surroundings";

/** How many steps of light there are in it, and how fast it falls off from the lamp. */
const STEPS = 4;
const FALLS_OFF = 1.5;
/** How much each step lightens what is behind it, and how much of the lamp's colour it adds (Oklab). What shines by itself takes none. */
const LIGHTER = 0.036;
const COLOURS = 0.85;
/** What is this much nearer the viewer than the lamp, in metres, has none of its glow before it. */
const HIDES_IT = 1.4;
/** How a lamp flickers: by which share of its glow, how fast, in radians a second, and how far one lamp is from the next in it. */
const FLICKERS = [{ by: 0.05, speed: 5, apart: 2 }, { by: 0.03, speed: 11.3, apart: 1 }] as const;

/** A glow in the air round every lamp and fire that is lit, in rings with a broken edge, which flickers a little. */
export const LAMP_GLOW: PixelTouch = {
  name: "lampGlow",
  needs: [THROUGH_THE_EYE],
  uniforms: ["glowCount", "glows", "glowTints"],
  glsl: `
uniform int glowCount;
uniform vec4 glows[${MOST_LAMPS}];
uniform vec4 glowTints[${MOST_LAMPS}];
void lampGlow(inout Shown here) {
  if (here.kind == ${KIND.glow}) return;
  for (int i = 0; i < ${MOST_LAMPS}; i++) {
    if (i >= glowCount) break;
    float off = length(vec2(here.p) + 0.5 - glows[i].xy) / glows[i].w;
    if (off > 1.0 || ((here.kind != ${KIND.none} || here.isOutline) && here.depth < glows[i].z - ${HIDES_IT.toFixed(1)})) continue;
    float steps = clamp(floor(pow(1.0 - off, ${FALLS_OFF.toFixed(1)}) * ${(STEPS + 0.2).toFixed(1)} + 0.05 + checker(here.p) * 0.5), 0.0, ${STEPS.toFixed(1)});
    here.lab = vec3(min(here.lab.x + ${LIGHTER} * steps, 0.97), here.lab.yz + ${COLOURS} * glowTints[i].xy * steps);
  }
}`,
  give(effect: Effect, { camera, light }: Surroundings) {
    const seen = light.lit.flatMap(({ at, colour, halo }, index) => {
      const spot = camera.spotOf(at);
      if (!halo || spot.depth < NEAREST) return [];
      const flicker = FLICKERS.reduce((share, { by, speed, apart }) => share + by * Math.sin(light.time * speed + index * apart), 1);
      const [, red, yellow] = tintOf(colour);
      return [{ glow: [spot.x, spot.y, spot.depth, halo * flicker * camera.densityAt(spot.depth)], tint: [red, yellow, 0, 0] }];
    });
    effect.setInt("glowCount", seen.length);
    effect.setArray4("glows", padded(seen.flatMap(({ glow }) => glow), MOST_LAMPS * 4));
    effect.setArray4("glowTints", padded(seen.flatMap(({ tint }) => tint), MOST_LAMPS * 4));
  },
};
