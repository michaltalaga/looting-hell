import type { Effect } from "@babylonjs/core";
import type { GroundMist } from "../../../../../domain/model/scenery";
import { oklabOf } from "../oklab";
import { KIND, MOST_LAMPS } from "../pixelShaders";
import type { PixelGiven, PixelTouch } from "./pixelTouch";
import type { FeetKeptClear } from "./surroundings";
import { LAMPS, THROUGH_THE_EYE } from "./surroundings";

/** How much of what lies in it mist hides, by how thick it is there, thinnest first: in steps, as pixel art has no half-seen pixels of its own. */
const STEPS = [[0.22, 0.14], [0.38, 0.3], [0.56, 0.46], [0.74, 0.62]] as const;
/** How thick mist of this thickness is midway between a bank and a gap, and how much thicker its banks are than the gaps. */
const AS_DRAWN = 0.6;
const EVENLY = 0.22;
const IN_BANKS = 2.3;
/** How much thinner it is at its top than on the ground. */
const THINS_UPWARD = 0.6;
/** How much of it whoever stands in it pushes aside, and between how many metres of them it closes again. */
const PUSHED_ASIDE = 0.8;
const ROUND_FEET = [0.7, 1.6] as const;
/** How far under the ground, in metres, it still lies, as in the bed of a stream. */
const IN_HOLLOWS = 0.6;
/** How much of a lamp's own light, and of its colour, shows in the mist next to it. */
const LIT_BY_LAMPS = [1.1, 1.8] as const;

/** Mist low over the ground, drawn out in banks that drift with clear ground between them, and part round whoever stands in it. Lamps light it in their own colour. */
export class GroundMistTouch implements PixelTouch {
  readonly name = "groundMist";
  readonly needs: readonly PixelGiven[];
  readonly uniforms = ["mistColour", "mistThick", "mistHigh"];
  readonly glsl = `
uniform vec3 mistColour;
uniform float mistThick, mistHigh;
/** Banks of mist, drawn out along the way they drift: from 0 to 1. */
float mistBank(vec2 on) {
  vec2 at = vec2(on.x * 0.34 + on.y * 0.12 - time * 0.14, on.y * 0.72 - on.x * 0.2);
  at += 0.55 * vec2(noise(on * 0.7 + time * 0.06), noise(on * 0.7 + 9.0 - time * 0.05));
  return noise(at) * 0.6 + noise(at * 2.3 + vec2(-time * 0.10, 3.0)) * 0.28 + noise(at * 5.1 + vec2(-time * 0.16, 8.0)) * 0.12;
}
void groundMist(inout Shown here) {
  if (mistThick <= 0.0 || here.kind == ${KIND.glow} || (here.kind == ${KIND.none} && !here.isOutline)) return;
  vec3 at = placeOf(here.p, here.depth);
  if (at.y >= mistHigh || at.y < -${IN_HOLLOWS.toFixed(1)}) return;
  float thick = (mistBank(at.xz) - 0.42) * ${IN_BANKS.toFixed(1)} + ${EVENLY} + mistThick - ${AS_DRAWN} - max(at.y, 0.0) / mistHigh * ${THINS_UPWARD.toFixed(1)};
  thick -= ${PUSHED_ASIDE.toFixed(1)} * (1.0 - smoothstep(${ROUND_FEET.map((metres) => metres.toFixed(1)).join(", ")}, offFeet(at)));
  thick += (checker(here.p) - 0.5) * 0.12;
  float hides = 0.0;
  ${STEPS.map(([from, share]) => `if (thick > ${from}) hides = ${share};`).join(" ")}
  if (hides == 0.0) return;
  vec3 lit = mistColour;
  for (int i = 0; i < ${MOST_LAMPS}; i++) {
    if (i >= lampCount) break;
    lit += lampTints[i] * vec3(${LIT_BY_LAMPS[0].toFixed(1)}, vec2(${LIT_BY_LAMPS[1].toFixed(1)})) * max(0.0, 1.0 - length(lamps[i].xz - at.xz) / lamps[i].w);
  }
  here.lab = mix(here.lab, lit, hides);
}`;
  private mist: GroundMist | null = null;

  constructor(feet: FeetKeptClear) {
    this.needs = [THROUGH_THE_EYE, LAMPS, feet];
  }

  /** The place has this mist from now on, or none. */
  show(mist: GroundMist | undefined): void {
    this.mist = mist ?? null;
  }

  give(effect: Effect): void {
    const { mist } = this;
    effect.setFloat("mistThick", (mist?.thickness ?? 0) / 100);
    if (!mist) return;
    effect.setFloat3("mistColour", ...oklabOf(mist.colour));
    effect.setFloat("mistHigh", mist.height);
  }
}
