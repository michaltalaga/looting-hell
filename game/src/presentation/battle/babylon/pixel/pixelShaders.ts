import { WIND } from "../wind/looseCloth";
import { WIND_GLSL } from "../wind/windShader";
import { LAND_GLSL } from "./pixelLand";

/** What a point of the scene belongs to, carried in its alpha: the picture draws outlines and shadows by it. */
export const KIND = { none: 0, ground: 1, scenery: 2, figure: 3, glow: 4, cliff: 5 } as const;
export type PixelKind = (typeof KIND)[keyof typeof KIND];

/** How far apart kinds lie in a point's alpha, so rounding never mixes two. */
const KIND_STEP = 40 / 255;
/** The alpha that says a point is of this kind. */
export const alphaOf = (kind: PixelKind): string => (kind * KIND_STEP).toFixed(4);
/** What a line drawn for the player, such as that round all that can be walked to, adds to the alpha of what it lies on: so little that a few over each other leave its kind as it was. */
export const LINE_ALPHA = (6 / 255).toFixed(4);
/** The least that this makes of a step between two kinds. */
const LINE_SHOWS = 0.06;
/** Defines `kindOf` a point of the scene, and whether it is of such a line. */
export const POINT_GLSL = `
float kindsIn(vec4 point) { return point.a / ${KIND_STEP.toFixed(6)}; }
int kindOf(vec4 point) { return int(kindsIn(point) + 0.5); }
bool isLine(vec4 point) { return kindsIn(point) - float(kindOf(point)) > ${LINE_SHOWS.toFixed(2)}; }`;

/** An art pixel's depth, in metres, its kind and whether it is of a line drawn for the player share one number: the kind counts the first of these, and a line adds the second. */
export const KIND_WORTH = 1024;
export const LINE_WORTH = KIND_WORTH / 2;
/** Defines `kindOf` and `depthOf` an art pixel, and whether it is of such a line. */
export const ART_GLSL = `
int kindOf(vec4 art) { return int(art.a / ${KIND_WORTH.toFixed(1)}); }
float depthOf(vec4 art) { return mod(art.a, ${LINE_WORTH.toFixed(1)}); }
bool isLine(vec4 art) { return mod(art.a, ${KIND_WORTH.toFixed(1)}) >= ${LINE_WORTH.toFixed(1)}; }`;
/** A shadow's points along an art pixel's side: its edge needs no more. */
export const SHADOW_ACROSS = 2;
/** A shadow lies on what an art pixel shows if that is no further from it than this, in metres, before or behind it, and than the ground an art pixel covers; else it lies on other ground, out of sight behind a rise. */
const ON_WHAT_SHOWS = 0.8;

/** Most lamps that light the board at once; the nearest to the camera's aim get a place. */
export const MOST_LAMPS = 12;

/** Defines `float noise(vec2 p)`: a smooth, repeatable number from 0 to 1, in patches one wide, and `hash`, a sudden one. */
export const NOISE_GLSL = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

/** Colours to and from Oklab, where a step of lightness looks alike in every colour. In and out are sRGB, as the screen shows them. */
export const OKLAB_GLSL = `
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 toLab(vec3 srgb) {
  vec3 c = toLinear(srgb);
  vec3 k = vec3(
    0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b,
    0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b,
    0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
  k = pow(max(k, 0.0), vec3(1.0 / 3.0));
  return vec3(
    0.2104542553 * k.x + 0.7936177850 * k.y - 0.0040720468 * k.z,
    1.9779984951 * k.x - 2.4285922050 * k.y + 0.4505937099 * k.z,
    0.0259040371 * k.x + 0.7827717662 * k.y - 0.8086757660 * k.z);
}
vec3 fromLab(vec3 l) {
  vec3 k = vec3(
    l.x + 0.3963377774 * l.y + 0.2158037573 * l.z,
    l.x - 0.1055613458 * l.y - 0.0638541728 * l.z,
    l.x - 0.0894841775 * l.y - 1.2914855480 * l.z);
  k = k * k * k;
  return toSrgb(clamp(vec3(
    4.0767416621 * k.x - 3.3077115913 * k.y + 0.2309699292 * k.z,
    -1.2684380046 * k.x + 2.6097574011 * k.y - 0.3413193965 * k.z,
    -0.0041960863 * k.x - 0.7034186147 * k.y + 1.7076147010 * k.z), 0.0, 1.0));
}`;

/**
 * The light on a point, in few steps so colours stay flat: hard tones by how far a face looks at the sun, a night
 * that darkens and cools everything, and rings of light round the lamps, each in its lamp's hue, their edges broken into a checker.
 * What shines by itself takes none of it: it only swells and fades a step, slowly, a patch at a time.
 */
export const LIGHT_GLSL = `
uniform vec3 sun;
uniform float night;
uniform int lampCount;
uniform vec4 lamps[${MOST_LAMPS}];
uniform vec3 lampTints[${MOST_LAMPS}];
uniform float time;
const vec3 NIGHT_TINT = vec3(0.0, 0.006, -0.030);
const float NIGHT_DARK = 0.14;
/** The tint of the lamp that lights this point most. */
vec3 litBy = vec3(0.0);
float lampNear(vec3 at) {
  float best = 0.0;
  for (int i = 0; i < ${MOST_LAMPS}; i++) {
    if (i >= lampCount) break;
    vec3 way = at - lamps[i].xyz;
    way.y *= 0.4;
    float near = 1.0 - length(way) / lamps[i].w;
    if (near > best) { best = near; litBy = lampTints[i]; }
  }
  return best;
}
/** How many of the three rings of lamplight a point is in, from 0 to 1; \`ragged\` breaks the rings' edges. */
float lampSteps(vec3 at, float ragged) {
  float near = lampNear(at);
  if (near <= 0.0) return 0.0;
  near += ragged * 0.05;
  return near > 0.62 ? 1.0 : near > 0.36 ? 0.66 : near > 0.12 ? 0.33 : 0.0;
}
vec3 underNight(vec3 lab, float lamp) {
  float dark = night * (1.0 - lamp);
  lab.x *= 1.0 - NIGHT_DARK * dark;
  lab.yz = mix(lab.yz, lab.yz * 0.8, dark) + NIGHT_TINT.yz * dark;
  return lab + litBy * lamp * night;
}
vec3 shining(vec3 lab, vec3 at) {
  float swell = sin(time * 1.1 + floor(at.x * 1.4) * 2.1 + floor(at.z * 1.7) * 1.3 + floor(at.y * 2.0));
  lab.x += swell > 0.55 ? 0.045 : swell < -0.6 ? -0.035 : 0.0;
  return lab;
}`;

/** Texels less opaque than this shine by themselves, whatever light falls on them. */
export const SHINES_BELOW = 0.9;

/** Steps of light on a surface: from this much facing the sun on, how lightness and the two hues change (Oklab), darkest first. */
export type Tones = readonly (readonly [from: number, lightness: number, green: number, blue: number])[];

/** The tones as a function of how far a face looks at the sun. */
export function tonesGlsl(tones: Tones): string {
  const steps = tones.map(([from, ...change]) => `if (facing >= ${from.toFixed(3)}) by = vec3(${change.map((value) => value.toFixed(4)).join(", ")});`);
  return `vec3 toneOf(float facing) { vec3 by = vec3(0.0); ${steps.join(" ")} return by; }`;
}

/** Puts a mesh's corners in the world, wherever its instance stands and however its baked bones bend it, its loose cloth as the wind has it. */
const WORLD_VERTEX = `
attribute vec3 position;
uniform float time;
${WIND_GLSL}
#include<bonesDeclaration>
#include<bakedVertexAnimationDeclaration>
#include<instancesDeclaration>
uniform mat4 viewProjection;`;
/** Puts a corner in the world, as `at`, and the way it faces, on its model's own axes, in `facing`. */
const toWorld = (normal = "vec3(0.0)") => `
  #include<instancesVertex>
  #include<bonesVertex>
  #include<bakedVertexAnimation>
  vec3 corner = position, facing = ${normal};
  blow(corner, facing, ${WIND}, finalWorld[3].xz, time);
  vec4 at = finalWorld * vec4(corner, 1.0);`;

/** Every solid thing: its place, the way it faces, its texture coordinates and how much of the light on it it shows go to the fragment. An instance with a colour of its own, always a grey, shows as much as that is bright. */
export const SOLID_VERTEX = `${WORLD_VERTEX}
attribute vec3 normal;
attribute vec2 uv;
varying vec3 vAt;
varying vec3 vNormal;
varying vec2 vUv;
varying float vLit;
void main() {
  ${toWorld("normal")}
  #ifdef INSTANCESCOLOR
  vLit = instanceColor.r;
  #else
  vLit = 1.0;
  #endif
  vAt = at.xyz;
  vNormal = mat3(finalWorld) * facing;
  vUv = uv;
  gl_Position = viewProjection * at;
}`;

/** Small flat things that carry a colour of their own per instance: rings, eyes, flames. */
export const INKED_VERTEX = `${WORLD_VERTEX}
attribute vec2 uv;
varying vec2 vUv;
varying vec3 vInk;
void main() {
  ${toWorld()}
  vUv = uv;
  #ifdef INSTANCESCOLOR
  vInk = instanceColor.rgb;
  #else
  vInk = vec3(0.0);
  #endif
  gl_Position = viewProjection * at;
}`;

/** Things pressed flat onto the ground along the light, however it lies: their shadows. What of them is under the ground throws none, and what falls on ground that is out of sight isn't seen. */
export const PRESSED_VERTEX = `${WORLD_VERTEX}
uniform vec2 slant;
uniform mat4 view;
varying float vAbove;
varying float vDeep;
${LAND_GLSL}
void main() {
  ${toWorld()}
  vAbove = at.y - landAt(at.xz);
  at.xz += slant * max(vAbove, 0.0);
  at.y = landAt(at.xz);
  vDeep = (view * at).z;
  gl_Position = viewProjection * at;
}`;
export const PRESSED_FRAGMENT = `varying float vAbove;
varying float vDeep;
uniform sampler2D art;
${ART_GLSL}
void main() {
  if (vAbove < 0.0) discard;
  vec4 shown = texelFetch(art, ivec2(gl_FragCoord.xy) / ${SHADOW_ACROSS}, 0);
  float covered = fwidth(vDeep) * ${SHADOW_ACROSS.toFixed(1)};
  if (abs(depthOf(shown) - vDeep) > ${ON_WHAT_SHOWS.toFixed(2)} + covered) discard;
  gl_FragColor = vec4(1.0);
}`;
