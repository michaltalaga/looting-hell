import type { PixelBeyond } from "./pixelBeyond";
import { ART_GLSL, KIND, NOISE_GLSL, OKLAB_GLSL, SHADOW_ACROSS } from "./pixelShaders";
import type { PixelTouch } from "./touches/pixelTouch";
import { readBy } from "./touches/pixelTouch";

/** Metres between an art pixel and a nearer one beside it that make an inner edge, and that part two things. */
const FOLD_GAP = 0.09;
const APART_GAP = 0.4;
/** A surface may slope this many times more from one art pixel to the next than it did before and still have no fold: each pixel's depth is that of one of its points. */
const SLOPE_SLACK = 2;

/** What is seen round a cellar: its red, green and blue. */
const UNDERGROUND = [0.03, 0.02, 0.025] as const;

/** The uniforms the finish reads itself, beside those of its touches. */
export const FINISH_UNIFORMS = ["time", "drift", "underground", "night"] as const;

/**
 * Outlines round what stands on the ground, folds inside it, shadows on the ground, and what lies beyond the board; then
 * the touches, in their order, each on what the one before has left.
 */
export const finishBefore = ({ colourGlsl }: PixelBeyond, touches: readonly PixelTouch[]): string => `
uniform sampler2D art;
uniform sampler2D shadows;
uniform float time;
uniform vec2 drift;
uniform float underground;
uniform float night;
const vec4 DARK = vec4(${UNDERGROUND.map((share) => share.toFixed(3)).join(", ")}, 1.0);
${OKLAB_GLSL}
${ART_GLSL}
${NOISE_GLSL}
bool body(int kind) { return kind == ${KIND.scenery} || kind == ${KIND.figure}; }
vec3 outlined(vec3 srgb) { vec3 l = toLab(srgb); return fromLab(vec3(min(l.x * 0.36, 0.25), l.yz * 0.55)); }
${colourGlsl}
/** What an art pixel shows: which it is, what it belongs to, whether it is the line round that, how deep it lies, in metres, and its colour (Oklab). */
struct Shown { ivec2 p; int kind; bool isOutline; float depth; vec3 lab; };
${readBy(touches).map(({ glsl }) => glsl).join("\n")}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(art, 0) - 1;
  vec4 me = texelFetch(art, p, 0);
  int kind = kindOf(me);
  float depth = depthOf(me);
  ivec2 way[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
  vec4 beside = vec4(0.0);
  float nearest = 9999.0;
  // How much nearer the nearest one beside it is than this surface's own slope would bring it: a wall seen almost edge-on has no folds.
  float gap = 0.0;
  bool slab = false;
  for (int i = 0; i < 4; i++) {
    vec4 next = texelFetch(art, clamp(p + way[i], ivec2(0), last), 0);
    vec4 behind = texelFetch(art, clamp(p - way[i], ivec2(0), last), 0);
    vec4 further = texelFetch(art, clamp(p - way[i] * 2, ivec2(0), last), 0);
    int nextKind = kindOf(next);
    if (nextKind == ${KIND.ground} || nextKind == ${KIND.cliff}) slab = true;
    if (!body(nextKind)) continue;
    float slope = max(kindOf(behind) == kind ? depthOf(behind) - depth : 0.0, kindOf(further) == kind ? (depthOf(further) - depth) * 0.5 : 0.0);
    gap = max(gap, depth - depthOf(next) - clamp(slope, 0.0, ${APART_GAP.toFixed(2)}) * ${SLOPE_SLACK.toFixed(1)});
    if (depthOf(next) < nearest) { nearest = depthOf(next); beside = next; }
  }
  bool isOutline = !body(kind) && kind != ${KIND.glow} && (nearest < depth + 0.12 || (kind == ${KIND.none} && nearest < 9000.0));
  vec3 c = me.rgb;
  float shown = 1.0;
  if (body(kind)) {
    if (gap > ${APART_GAP.toFixed(2)}) c = outlined(beside.rgb);
    else if (gap > ${FOLD_GAP.toFixed(2)}) { vec3 l = toLab(c); c = fromLab(vec3(l.x * 0.62, l.yz * 0.9)); }
  } else if (kind != ${KIND.glow}) {
    if (isOutline) c = outlined(beside.rgb);
    else if (kind == ${KIND.none}) { vec4 far = underground > 0.5 ? DARK : beyond(p, slab); c = far.rgb; shown = far.a; }
    else if (kind == ${KIND.ground}) {
      float dark = 0.0;
      for (int i = 0; i < ${SHADOW_ACROSS * SHADOW_ACROSS}; i++) dark += texelFetch(shadows, p * ${SHADOW_ACROSS} + ivec2(i % ${SHADOW_ACROSS}, i / ${SHADOW_ACROSS}), 0).r;
      if (dark > ${(SHADOW_ACROSS * SHADOW_ACROSS) / 2 - 0.5}) { vec3 l = toLab(c); c = fromLab(vec3(l.x * 0.74, l.y * 0.8 + 0.012, l.z * 0.7 - 0.012)); }
    }
  }
  ${touches.length > 0 ? touchedUp(touches) : ""}
  gl_FragColor = vec4(c, shown);
}`;

/** The touches, one after another, on all but the lines drawn for the player, whose colours say something. The line round something lies as deep as that does. */
const touchedUp = (touches: readonly PixelTouch[]): string => `
  if (isOutline || !isLine(me)) {
    Shown here = Shown(p, kind, isOutline, isOutline ? nearest : depth, toLab(c));
    ${touches.map(({ name }) => `${name}(here);`).join(" ")}
    c = fromLab(here.lab);
  }`;
