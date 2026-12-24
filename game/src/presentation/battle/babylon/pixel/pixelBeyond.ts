import { NOISE_GLSL } from "./pixelShaders";

/** What the picture shows where nothing stands: GLSL that may use the picture's time and drift. */
export interface PixelBeyond {
  /** Defines `vec4 beyond(ivec2 p, bool slab)`: the colour of an art pixel with nothing in it, and how opaque it is; `slab`: it lies along the board's edge. */
  readonly colourGlsl: string;
  /** Defines `vec3 over(ivec2 p, vec3 c)`: an art pixel of colour `c` with what drifts over the whole picture. */
  readonly overGlsl: string;
}

/** Hell: slow smoke lit from far below, in five flat colours, its bands broken into a checker, and embers rising over everything, one now and then in each square of the picture. */
export const HELL_BEYOND: PixelBeyond = {
  colourGlsl: `
${NOISE_GLSL}
vec4 beyond(ivec2 p, bool slab) {
  if (slab) return vec4(0.05, 0.02, 0.03, 1.0);
  vec2 at = (vec2(p) + drift) / 34.0;
  float glow = noise(at * vec2(0.6, 1.0) + vec2(0.0, -time * 0.10)) * 0.62 + noise(at * vec2(1.7, 2.6) + vec2(3.0, -time * 0.22)) * 0.38;
  glow += (float((p.x + p.y) & 1) - 0.5) * 0.045;
  if (glow > 0.74) return vec4(0.52, 0.16, 0.06, 1.0);
  if (glow > 0.63) return vec4(0.33, 0.08, 0.05, 1.0);
  if (glow > 0.50) return vec4(0.20, 0.05, 0.05, 1.0);
  if (glow > 0.36) return vec4(0.12, 0.035, 0.045, 1.0);
  return vec4(0.075, 0.025, 0.035, 1.0);
}`,
  overGlsl: `
bool ember(ivec2 p) {
  vec2 square = floor(vec2(p) / 48.0);
  float id = hash(square + 7.0);
  float life = fract(time * (0.05 + id * 0.06) + id);
  vec2 at = (square + vec2(0.2 + 0.6 * id + 0.12 * sin(time * 0.9 + id * 40.0), life)) * 48.0;
  return id > 0.55 && life < 0.85 && ivec2(at) == p;
}
vec3 over(ivec2 p, vec3 c) { return ember(p) ? vec3(1.0, 0.58, 0.16) : c; }`,
};

const NOTHING_OVER = "vec3 over(ivec2 p, vec3 c) { return c; }";

/** Nothing but this colour (`#rrggbb`), for looking at a thing by itself. */
export function plainBeyond(colour: string): PixelBeyond {
  const channels = [1, 3, 5].map((at) => (Number.parseInt(colour.slice(at, at + 2), 16) / 255).toFixed(4));
  return { colourGlsl: `vec4 beyond(ivec2 p, bool slab) { return vec4(${channels.join(", ")}, 1.0); }`, overGlsl: NOTHING_OVER };
}

/** Nothing at all, for a picture cut out round what is in it. */
export const NOTHING_BEYOND: PixelBeyond = { colourGlsl: "vec4 beyond(ivec2 p, bool slab) { return vec4(0.0); }", overGlsl: NOTHING_OVER };
