import type { Effect } from "@babylonjs/core";
import type { PlaceColours } from "../../../../../domain/model/scenery";
import { oklabOf } from "../oklab";
import { KIND } from "../pixelShaders";
import type { PixelGiven, PixelTouch } from "./pixelTouch";
import type { FeetKeptClear } from "./surroundings";
import { THROUGH_THE_EYE } from "./surroundings";

/** Things keep the colours they are painted in. */
const AS_PAINTED: PlaceColours = { shadows: "#808080", lights: "#808080", contrast: 100, vividness: 100 };
/** A place's colour tints things by its own strength, but by no more than this, in Oklab: a purer one would drown them. */
const STRONGEST_TINT = 0.07;
/** What is no darker than the first of these lightnesses (Oklab) leans to the shadows' colour, what is no lighter than the last to the lights'. */
const FROM_DARK_TO_LIGHT = [0.18, 0.72] as const;
/** The lightness that contrast leaves as it is: about that of the ground. */
const MIDDLE = 0.36;
/** How much of it fighters take, so that they stand out from the place. */
const ON_FIGHTERS = 0.55;
/** A place may make reds redder, never duller, as blood is the one bright hue of the game: how red (Oklab) what is painted has to be for that, from a little to wholly, and how much of its red it would have to lose. */
const REDS = [0.07, 0.1] as const;
const DULLED = 0.015;
/** How much of it the ground right at somebody's feet takes, and between how many metres of them that grows to all of it: the light there tells whose they are, so it keeps its colour. */
const AT_FEET = 0.25;
const CLEAR_OF_FEET = [0.75, 1.5] as const;

/** Gives a picture the colours of the place it is of: dark and light each lean to a colour, as if one light lay over all of it. */
export class PlaceColoursTouch implements PixelTouch {
  readonly name = "placeColours";
  readonly needs: readonly PixelGiven[];
  readonly uniforms = ["placeTints", "placeStrength"];
  readonly glsl = `
uniform vec4 placeTints;
uniform vec2 placeStrength;
void placeColours(inout Shown here) {
  float share = here.kind == ${KIND.figure} ? ${ON_FIGHTERS.toFixed(2)} : 1.0;
  if (here.kind == ${KIND.ground}) share = mix(${AT_FEET.toFixed(2)}, 1.0, smoothstep(${CLEAR_OF_FEET.map((metres) => metres.toFixed(2)).join(", ")}, offFeet(placeOf(here.p, here.depth))));
  float light = smoothstep(${FROM_DARK_TO_LIGHT.map((lightness) => lightness.toFixed(2)).join(", ")}, here.lab.x);
  vec3 tinted = vec3((here.lab.x - ${MIDDLE}) * placeStrength.x + ${MIDDLE}, here.lab.yz * placeStrength.y + mix(placeTints.xy, placeTints.zw, light));
  share *= 1.0 - smoothstep(${REDS.map((red) => red.toFixed(2)).join(", ")}, here.lab.y) * smoothstep(0.0, ${DULLED}, here.lab.y - tinted.y);
  here.lab = mix(here.lab, tinted, share);
}`;
  private colours = AS_PAINTED;

  constructor(feet: FeetKeptClear) {
    this.needs = [THROUGH_THE_EYE, feet];
  }

  /** The picture is of a place with these colours from now on; none: as things are painted. */
  show(colours: PlaceColours | undefined): void {
    this.colours = colours ?? AS_PAINTED;
  }

  give(effect: Effect): void {
    const { shadows, lights, contrast, vividness } = this.colours;
    effect.setFloat4("placeTints", ...placeTintOf(shadows), ...placeTintOf(lights));
    effect.setFloat2("placeStrength", contrast / 100, vividness / 100);
  }
}

/** Which way a colour leans whatever takes it on, from green to red and from blue to yellow (Oklab). */
export function placeTintOf(colour: string): [red: number, yellow: number] {
  const [, red, yellow] = oklabOf(colour);
  const held = Math.min(1, STRONGEST_TINT / Math.max(Math.hypot(red, yellow), STRONGEST_TINT));
  return [red * held, yellow * held];
}
