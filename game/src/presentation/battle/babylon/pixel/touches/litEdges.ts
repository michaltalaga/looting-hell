import type { Effect } from "@babylonjs/core";
import { Vector3 } from "../../../../space/vector3";
import type { BattleComponents } from "../../../components/components";
import type { PixelCamera } from "../pixelCamera";
import { tintOf } from "../pixelLight";
import { KIND } from "../pixelShaders";
import type { PixelTouch, Surroundings } from "./pixelTouch";
import { nearestTo, padded, THROUGH_THE_EYE } from "./surroundings";

type Lit = BattleComponents["lit"];

/** Fighters that lamps light an edge of at once, at most: those nearest to where the camera aims. */
const MOST_LIT = 32;
/** A fighter's light falls on whatever of a figure is no further than this from where they stand, in metres. */
const ON_THEM = 1.3;
/** How much lighter an edge gets by a lamp of full strength, how much of the lamp's colour it takes (Oklab), and the least it is lit up to, however dark it is painted. */
const LIGHTER = 0.28;
const COLOURS = 3.9;
const LIT_UP_TO = 0.3;
const LIGHTEST = 0.95;
/** How much of its own colour an edge keeps. */
const KEEPS = 0.8;
/** What the sun or the moon does to the edges of whoever no lamp lights: how much lighter, and which way it leans, by day and by night (Oklab). */
const SKY = { day: [0.07, 0.002, 0.012], night: [0.108, -0.005, -0.021] } as const;
/** An art pixel is at an edge if the one beside it toward the light shows something else, or something this much deeper, in metres. */
const DEEPER = 0.22;
/** Light that comes from less than this share across (or up) the picture lights no edge on that side. */
const ASIDE = 0.35;

/** A lit edge on whoever stands with their side to a lamp or a fire, one art pixel wide and in its colour; and a pale one toward the sky's light on everybody else. */
export class LitEdgesTouch implements PixelTouch {
  readonly name = "litEdges";
  readonly needs = [THROUGH_THE_EYE];
  readonly uniforms = ["skyWay", "skyTint", "litCount", "litAt", "litWay"];
  readonly glsl = `
uniform vec2 skyWay;
uniform vec3 skyTint;
uniform int litCount;
uniform vec4 litAt[${MOST_LIT}];
uniform vec4 litWay[${MOST_LIT}];
bool endsAt(ivec2 p, float depth) {
  vec4 there = texelFetch(art, clamp(p, ivec2(0), textureSize(art, 0) - 1), 0);
  return !body(kindOf(there)) || depthOf(there) > depth + ${DEEPER};
}
void litEdges(inout Shown here) {
  if (here.kind != ${KIND.figure}) return;
  vec3 at = placeOf(here.p, here.depth);
  vec2 way = skyWay;
  vec3 tint = skyTint;
  float nearest = ${ON_THEM.toFixed(1)};
  for (int i = 0; i < ${MOST_LIT}; i++) {
    if (i >= litCount) break;
    vec3 off = at - litAt[i].xyz;
    float far = length(vec3(off.x, off.y * 0.5, off.z));
    if (far < nearest) { nearest = far; way = litWay[i].xy; tint = vec3(${LIGHTER} * litAt[i].w, litWay[i].zw); }
  }
  ivec2 beside = ivec2(sign(way));
  bool isEdge = (abs(way.x) > ${ASIDE} && endsAt(here.p + ivec2(beside.x, 0), here.depth)) || (abs(way.y) > ${ASIDE} && endsAt(here.p + ivec2(0, beside.y), here.depth));
  if (isEdge) here.lab = vec3(min(max(here.lab.x, ${LIT_UP_TO.toFixed(1)}) + tint.x, ${LIGHTEST}), here.lab.yz * ${KEEPS.toFixed(1)} + tint.yz);
}`;
  private lit: readonly Lit[] = [];

  /** Light falls on these, and on nobody else. */
  follow(lit: readonly Lit[]): void {
    this.lit = lit;
  }

  give(effect: Effect, { camera, light: { sun, night } }: Surroundings): void {
    const near = nearestTo(camera.target, this.lit.map((each) => ({ ...each, x: each.at.x, z: each.at.z })), MOST_LIT);
    effect.setFloat2("skyWay", ...acrossPicture(camera, sun));
    const [lighter, red, yellow] = SKY.day.map((by, which) => by + ((SKY.night[which] ?? by) - by) * night) as [number, number, number];
    effect.setFloat3("skyTint", lighter, red, yellow);
    effect.setInt("litCount", near.length);
    effect.setArray4("litAt", padded(near.flatMap(({ at, strength }) => [at.x, at.y, at.z, strength]), MOST_LIT * 4));
    effect.setArray4("litWay", padded(near.flatMap(({ toward, colour, strength }) => [...acrossPicture(camera, toward), ...tinted(colour, strength)]), MOST_LIT * 4));
  }
}

function tinted(colour: string, strength: number): [number, number] {
  const [, red, yellow] = tintOf(colour);
  return [red * COLOURS * strength, yellow * COLOURS * strength];
}

/** Which way in the picture something lies that is this way in the world: to its right, and up. */
function acrossPicture({ lines: { right, up } }: PixelCamera, way: { readonly x: number; readonly y: number; readonly z: number }): [number, number] {
  const [x, y] = [Vector3.Dot(way, right), Vector3.Dot(way, up)];
  const long = Math.hypot(x, y) || 1;
  return [x / long, y / long];
}
