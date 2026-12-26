import { WET_BANK } from "./liquidBody";

/** Most fires a liquid mirrors at once. */
export const MOST_FIRES = 6;

/** The values the shader takes, by name, each a vec4 or so many of them. */
export const LIQUID_UNIFORMS = [
  /** The clock in seconds; how fast it runs, in metres a second; how high its waves are; how rough it is. */
  { name: "liquidMoves", size: 4, type: "vec4" },
  /** How murky it is; how much froth and scum it has; how many fires it mirrors. */
  { name: "liquidHolds", size: 4, type: "vec4" },
  /** Its colour where it is deep; how much it mirrors of the fire in the sky. */
  { name: "liquidDeep", size: 4, type: "vec4" },
  { name: "liquidShallow", size: 4, type: "vec4" },
  { name: "liquidFroth", size: 4, type: "vec4" },
  { name: "liquidScum", size: 4, type: "vec4" },
  /** The haze it mirrors low in the sky. */
  { name: "liquidHaze", size: 4, type: "vec4" },
  /** Each fire's place, with how far it lights; and its colour, as bright as it is now. */
  { name: "liquidFires", size: 4, type: "vec4", arraySize: MOST_FIRES },
  { name: "liquidFlames", size: 4, type: "vec4", arraySize: MOST_FIRES },
];

export const LIQUID_VERTEX = {
  CUSTOM_VERTEX_DEFINITIONS: "attribute vec4 lie; attribute vec3 run; varying vec4 vLie; varying vec3 vRun;",
  CUSTOM_VERTEX_MAIN_END: "vLie = lie; vRun = run;",
};

const DEFINITIONS = `
varying vec4 vLie;
varying vec3 vRun;
uniform sampler2D liquidWaves;
/** How long it is drawn drifting one way before it starts over, unseen, in seconds. */
const float LIQUID_DRIFT = 5.0;
/** It is as deep as it gets this far from the shore, in metres. */
const float LIQUID_SHELF = 1.0;
const float LIQUID_BANK = ${WET_BANK.toFixed(2)};
/** Boiling: how far apart bubbles come up, in metres. */
const float LIQUID_BUBBLES = 0.34;
/** How much of the moon's and the lamps' own gloss is kept. */
const float LIQUID_GLITTER = 0.1;
/** What it mirrors of the sky: smoke, and the fire in it. */
const vec3 LIQUID_SMOKE = vec3(0.030, 0.020, 0.024);
const vec3 LIQUID_GLOW = vec3(0.62, 0.17, 0.05);

/** The waves as they drift, in a picture this many metres wide: drawn twice over, each fading out before it is carried too far, so the stream may run faster in its middle than by its shores. */
vec4 liquidDrift(vec2 at, vec2 drift, float wide, float shift) {
  float turn = liquidMoves.x / LIQUID_DRIFT + texture2D(liquidWaves, at / 11.0).b * 1.7 + shift;
  float one = fract(turn), two = fract(turn + 0.5);
  vec4 first = texture2D(liquidWaves, (at - drift * (one - 0.5) * LIQUID_DRIFT) / wide + shift);
  vec4 second = texture2D(liquidWaves, (at - drift * (two - 0.5) * LIQUID_DRIFT) / wide + shift + 0.37);
  return mix(first, second, abs(one * 2.0 - 1.0));
}
vec3 liquidRoll(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xxy + p.yzz) * p.zyx);
}
/** A bubble that swells and bursts, now here, now there: how its skin slopes (x, y), how much of it there is (z), and how bright its rim is (w). */
vec4 liquidBubble(vec2 at, float size) {
  vec2 cell = floor(at / size);
  float beat = liquidMoves.x * 0.45 + liquidRoll(cell).x * 7.0;
  vec3 roll = liquidRoll(cell + floor(beat) * 17.0);
  // They come up in patches, which wander.
  float seethes = texture2D(liquidWaves, cell * size / 5.0 + liquidMoves.x * 0.004).b;
  float age = fract(beat);
  float wide = size * (0.10 + 0.32 * roll.z) * smoothstep(0.0, 0.7, age);
  vec2 off = at - (cell + 0.5 + (roll.xy - 0.5) * 0.25) * size;
  float out_ = length(off) / max(wide, 0.0001);
  if (roll.z < mix(1.1, 0.1, smoothstep(0.42, 0.75, seethes))) return vec4(0.0);
  if (age > 0.8) {
    // Burst: a ring that spreads and dies.
    float ring = 1.0 - smoothstep(0.0, 0.25, abs(out_ - 0.8 - (age - 0.8) * 3.0));
    return vec4(off / max(wide, 0.0001) * ring * 0.5, 0.0, ring * (1.0 - age) * 2.0);
  }
  float there = 1.0 - smoothstep(0.9, 1.0, out_);
  return vec4(off / max(wide, 0.0001) * there * 1.4, there, smoothstep(0.72, 0.95, out_) * there);
}
/** The smoke over the board as the liquid mirrors it. */
vec3 liquidSky(vec3 way) {
  float up = max(way.y, 0.0);
  float cloud = texture2D(liquidWaves, way.xz / (up + 0.4) * 0.16 + liquidMoves.x * 0.003).b;
  return mix(liquidHaze.rgb * 0.5, LIQUID_SMOKE, smoothstep(0.0, 0.5, up)) + LIQUID_GLOW * liquidDeep.a * pow(smoothstep(0.42, 0.85, cloud), 1.6);
}`;

/** The liquid's colour, how much it hides of what lies under it, and which way its surface faces. */
const SURFACE = `
float liquidRough = liquidMoves.w;
float liquidShine = 1.0;
{
  vec2 at = vRun.xy;
  vec2 drift = vLie.zw * liquidMoves.y;
  vec4 swell = liquidDrift(at, drift, 4.3, 0.0);
  vec4 chop = liquidDrift(at, drift * 1.25, 1.35, 0.21);
  vec4 still = texture2D(liquidWaves, at / 2.6 + 0.4);
  // The shore: ragged, and lapped at.
  float shore = vLie.x + (still.b - 0.5) * 0.42 + (chop.b - 0.5) * 0.10 + sin(liquidMoves.x * 0.8 + still.g * 12.0) * 0.012;
  if (shore < -LIQUID_BANK) discard;
  float full = 1.0 - pow(1.0 - clamp(shore / LIQUID_SHELF, 0.0, 1.0), 2.4);
  // Stones and bars on the bed, which stand near the surface at a ford.
  float deep = vLie.y * full - 0.055 * smoothstep(0.42, 0.7, texture2D(liquidWaves, at / 3.7 + 0.13).b) * (1.0 - smoothstep(0.12, 0.3, vLie.y));
  float wet = smoothstep(0.0, 0.035, deep);

  // Threads of scum stretched along the way it runs, all of them drifting at one speed so they never shear apart.
  vec2 way = normalize(vLie.zw + vec2(0.0001, 0.0));
  vec2 along = vec2(dot(at, way) - liquidMoves.x * liquidMoves.y * 0.8, dot(at, vec2(-way.y, way.x)));
  float runs = smoothstep(0.35, 0.8, length(vLie.zw));
  float threads = mix(swell.b, texture2D(liquidWaves, along * vec2(0.075, 0.34) + (swell.rg - 0.5) * 0.10).b, runs * 0.8);
  float scum = smoothstep(0.50, 0.72, threads + (chop.b - 0.5) * 0.25) * liquidHolds.z * smoothstep(0.0, 0.25, deep);
  // The same stretched far longer, so that a stream has light and dark in it from afar too, and froth gathered in lines down the current.
  vec4 broad = texture2D(liquidWaves, mix(at / 9.0, along * vec2(0.034, 0.15), runs) + (swell.rg - 0.5) * 0.07);
  scum = max(scum, smoothstep(0.52, 0.66, broad.b) * liquidHolds.z * full);
  float lines = smoothstep(0.74, 0.95, broad.a) * smoothstep(0.25, 0.8, chop.a) * runs;

  // Froth: in a web along the shores and where it runs shallow over stones, torn into flecks.
  float edge = 1.0 - smoothstep(0.02, 0.30, shore);
  float riffle = (1.0 - smoothstep(0.03, 0.12, deep)) * runs;
  float froth = smoothstep(0.35, 0.95, chop.a * (0.55 + 0.6 * swell.b) + edge * 0.35 + riffle * 0.18 - 0.28) * clamp(edge + riffle * 0.6 + smoothstep(0.62, 0.8, swell.b) * 0.35, 0.0, 1.0) * liquidHolds.y * wet;
  froth = max(froth, lines * liquidHolds.y * wet * 0.8);

  vec2 slope = (swell.rg - 0.5) * 1.5 + (chop.rg - 0.5) * 1.0 + (texture2D(liquidWaves, at / 0.62 + liquidMoves.x * 0.021).rg - 0.5) * 0.35;
  slope *= liquidMoves.z * (0.45 + 0.55 * full);

  float murk = 1.0 - exp(-deep * liquidHolds.x);
  vec3 colour = mix(liquidShallow.rgb, liquidDeep.rgb, 1.0 - exp(-deep * liquidHolds.x * 0.22));
  // Crests let the light through; hollows don't.
  colour = mix(colour, liquidShallow.rgb, smoothstep(0.55, 0.85, swell.b * 0.6 + chop.b * 0.4) * 0.45 * murk);
  colour = mix(colour, liquidScum.rgb, scum);

  float boiling = vRun.z * smoothstep(0.12, 0.3, deep);
  if (boiling > 0.0) {
    vec4 large = liquidBubble(at + slope * 0.02, LIQUID_BUBBLES);
    vec4 small = liquidBubble(at + 3.7, LIQUID_BUBBLES * 0.47);
    slope = mix(slope, vec2(0.0), clamp(large.z + small.z, 0.0, 1.0) * boiling) - (large.xy + small.xy) * boiling;
    colour = mix(colour, liquidShallow.rgb, (large.z + small.z) * 0.22 * boiling);
    froth = max(froth, (large.w * 0.24 + small.w * 0.18) * boiling);
  }
  colour = mix(colour, liquidFroth.rgb, froth);
  // In the shade of its banks.
  colour *= mix(0.45, 1.0, smoothstep(0.0, 0.55, shore + (1.0 - smoothstep(0.1, 0.4, vLie.y)) * 0.5));

  // The bank it wets: dark, and shining a little.
  float damp = (1.0 - smoothstep(0.0, LIQUID_BANK, -shore)) * 0.72;
  surfaceAlbedo = mix(liquidDeep.rgb * 0.35, colour, wet);
  alpha = mix(damp, clamp(max(murk, froth), damp, 1.0), wet);
  liquidRough = mix(0.5, mix(liquidRough, 0.62, clamp(froth + scum * 0.5, 0.0, 1.0)), wet);
  liquidShine = wet * (1.0 - 0.8 * froth) * (1.0 - 0.5 * scum);
  normalW = normalize(normalW - vec3(slope.x, 0.0, slope.y) * wet);
}`;

/** What it mirrors: the smoke in the sky, more the flatter it is looked at, and every fire near it. */
const MIRRORED = `
{
  float flat_ = pow(1.0 - clamp(dot(normalW, viewDirectionW), 0.0, 1.0), 2.6);
  vec3 way = reflect(-viewDirectionW, normalW);
  vec3 mirrored = liquidSky(way) * (0.10 + 0.85 * flat_);
  for (int i = 0; i < ${MOST_FIRES}; i++) {
    if (float(i) >= liquidHolds.w) break;
    vec3 to = liquidFires[i].xyz - vPositionW;
    float far = length(to);
    float near = clamp(1.0 - far / liquidFires[i].w, 0.0, 1.0);
    mirrored += liquidFlames[i].rgb * near * near * pow(max(dot(way, to / far), 0.0), 90.0) * 1.6;
  }
  finalEmissive += mirrored * liquidShine;
  // The moon glitters on the waves, but never so much that it whites them out.
  vec3 glitter = finalSpecularScaled * LIQUID_GLITTER * liquidShine;
  finalSpecularScaled = glitter / (1.0 + glitter * 2.2);
  alpha = clamp(alpha + dot(mirrored * liquidShine + finalSpecularScaled, vec3(0.33)), 0.0, 1.0);
}`;

export const LIQUID_FRAGMENT = {
  CUSTOM_FRAGMENT_DEFINITIONS: DEFINITIONS,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS: SURFACE,
  "!float microSurface=reflectivityOut\\.microSurface;float roughness=reflectivityOut\\.roughness;": "float microSurface=1.0-liquidRough;float roughness=liquidRough;",
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: MIRRORED,
};
