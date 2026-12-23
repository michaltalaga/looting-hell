import { Color4, Constants, EffectRenderer, EffectWrapper, RenderTargetTexture } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, Camera, Effect, Material, Scene } from "@babylonjs/core";
import type { PixelLens } from "./pixelLens";
import { KIND, OKLAB_GLSL } from "./pixelShaders";

/** Points along an art pixel's side: more read shapes truer, but there must not be more than this many in all, or a frame costs too much. */
const POINTS_ACROSS = [4, 3, 2] as const;
const MOST_POINTS = 5_200_000;
const MOST_IN_PIXEL = 16;
/** A shadow's points along an art pixel's side: its edge needs no more. */
const SHADOW_ACROSS = 2;
/** An art pixel belongs to something standing on the ground once this share of its points does. */
const SOLID_SHARE = 0.44;
/** Metres between an art pixel and a nearer one beside it that make an inner edge, and that part two things. */
const FOLD_GAP = 0.09;
const APART_GAP = 0.4;
/** A surface may slope this many times more from one art pixel to the next than it did before and still have no fold: each pixel's depth is that of one of its points. */
const SLOPE_SLACK = 2;
/** An art pixel's depth and kind share one number: the kind counts these. */
const KIND_WORTH = 1024;

/** The size of the picture, in art pixels, and how big each is on the canvas, in the canvas's own pixels. */
export interface PictureSize {
  readonly columns: number;
  readonly rows: number;
  readonly pixel: number;
}

/** Each art pixel takes the commonest colour of its points, never a mix, and that point's depth and kind. */
const voteThrough = ({ depthGlsl }: PixelLens): string => `
uniform sampler2D points;
uniform highp sampler2D depths;
uniform int across;
int kindOf(vec4 point) { return int(point.a * 255.0 / 40.0 + 0.5); }
bool standing(int kind) { return kind == ${KIND.scenery} || kind == ${KIND.figure} || kind == ${KIND.glow}; }
void main() {
  ivec2 first = ivec2(gl_FragCoord.xy) * across;
  int count = across * across;
  vec4 at[${MOST_IN_PIXEL}];
  int up = 0;
  bool alike = true;
  for (int i = 0; i < ${MOST_IN_PIXEL}; i++) {
    if (i >= count) break;
    at[i] = texelFetch(points, first + ivec2(i % across, i / across), 0);
    if (standing(kindOf(at[i]))) up++;
    if (at[i] != at[0]) alike = false;
  }
  int best = 0;
  if (!alike) {
    bool solid = float(up) >= ${SOLID_SHARE.toFixed(2)} * float(count);
    int most = -1;
    for (int i = 0; i < ${MOST_IN_PIXEL}; i++) {
      if (i >= count) break;
      if (standing(kindOf(at[i])) != solid) continue;
      int votes = 0;
      for (int j = 0; j < ${MOST_IN_PIXEL}; j++) {
        if (j >= count) break;
        vec4 off = at[i] - at[j];
        if (dot(off, off) < 0.0006) votes++;
      }
      if (votes > most) { most = votes; best = i; }
    }
  }
  float depth = texelFetch(depths, first + ivec2(best % across, best / across), 0).r;
  gl_FragColor = vec4(at[best].rgb, float(kindOf(at[best]) * ${KIND_WORTH}) + ${depthGlsl});
}`;

/** Outlines round what stands on the ground, folds inside it, shadows on the ground, and the hell beyond the board. */
const FINISH = `
uniform sampler2D art;
uniform sampler2D shadows;
uniform float time;
uniform vec2 drift;
${OKLAB_GLSL}
int kindOf(vec4 p) { return int(p.a / ${KIND_WORTH.toFixed(1)}); }
float depthOf(vec4 p) { return mod(p.a, ${KIND_WORTH.toFixed(1)}); }
bool body(int kind) { return kind == ${KIND.scenery} || kind == ${KIND.figure}; }
vec3 outlined(vec3 srgb) { vec3 l = toLab(srgb); return fromLab(vec3(min(l.x * 0.36, 0.25), l.yz * 0.55)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** Slow smoke lit from far below, in five flat colours, its bands broken into a checker. */
vec3 beyond(ivec2 p) {
  vec2 at = (vec2(p) + drift) / 34.0;
  float glow = noise(at * vec2(0.6, 1.0) + vec2(0.0, -time * 0.10)) * 0.62 + noise(at * vec2(1.7, 2.6) + vec2(3.0, -time * 0.22)) * 0.38;
  glow += (float((p.x + p.y) & 1) - 0.5) * 0.045;
  if (glow > 0.74) return vec3(0.52, 0.16, 0.06);
  if (glow > 0.63) return vec3(0.33, 0.08, 0.05);
  if (glow > 0.50) return vec3(0.20, 0.05, 0.05);
  if (glow > 0.36) return vec3(0.12, 0.035, 0.045);
  return vec3(0.075, 0.025, 0.035);
}
/** Embers rising over everything: one now and then in each square of the picture. */
bool ember(ivec2 p) {
  vec2 square = floor(vec2(p) / 48.0);
  float id = hash(square + 7.0);
  float life = fract(time * (0.05 + id * 0.06) + id);
  vec2 at = (square + vec2(0.2 + 0.6 * id + 0.12 * sin(time * 0.9 + id * 40.0), life)) * 48.0;
  return id > 0.55 && life < 0.85 && ivec2(at) == p;
}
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
  vec3 c = me.rgb;
  if (body(kind)) {
    if (gap > ${APART_GAP.toFixed(2)}) c = outlined(beside.rgb);
    else if (gap > ${FOLD_GAP.toFixed(2)}) { vec3 l = toLab(c); c = fromLab(vec3(l.x * 0.62, l.yz * 0.9)); }
  } else if (kind != ${KIND.glow}) {
    if (nearest < depth + 0.12 || (kind == ${KIND.none} && nearest < 9000.0)) c = outlined(beside.rgb);
    else if (kind == ${KIND.none}) c = slab ? vec3(0.05, 0.02, 0.03) : beyond(p);
    else if (kind == ${KIND.ground}) {
      float dark = 0.0;
      for (int i = 0; i < ${SHADOW_ACROSS * SHADOW_ACROSS}; i++) dark += texelFetch(shadows, p * ${SHADOW_ACROSS} + ivec2(i % ${SHADOW_ACROSS}, i / ${SHADOW_ACROSS}), 0).r;
      if (dark > ${(SHADOW_ACROSS * SHADOW_ACROSS) / 2 - 0.5}) { vec3 l = toLab(c); c = fromLab(vec3(l.x * 0.74, l.y * 0.8 + 0.012, l.z * 0.7 - 0.012)); }
    }
  }
  if (ember(p)) c = vec3(1.0, 0.58, 0.16);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Every art pixel as a square of the canvas's own pixels, all the same size. */
const SHOW = `
uniform sampler2D picture;
uniform int pixel;
void main() { gl_FragColor = vec4(texelFetch(picture, ivec2(gl_FragCoord.xy) / pixel, 0).rgb, 1.0); }`;

/** What changes from picture to picture. */
export interface PictureMoment {
  readonly time: number;
  /** How far the smoke beyond the board has moved with the camera, in art pixels. */
  readonly drift: { readonly x: number; readonly y: number };
}

/** The targets a picture of one size is drawn through. */
interface Targets {
  readonly size: PictureSize;
  readonly across: number;
  readonly points: RenderTargetTexture;
  readonly shadows: RenderTargetTexture;
  readonly art: RenderTargetTexture;
  readonly picture: RenderTargetTexture;
}

/**
 * Turns the scene into pixel art: it is drawn several points to an art pixel, each art pixel takes its commonest
 * colour, outlines and shadows are added pixel by pixel, and the picture goes on the canvas in whole squares.
 */
export class PixelPicture {
  private readonly scene: Scene;
  private readonly engine: AbstractEngine;
  private readonly camera: Camera;
  private readonly pressed: Material;
  private readonly renderer: EffectRenderer;
  private readonly passes: Record<"vote" | "finish" | "show", EffectWrapper>;
  private targets: Targets | null = null;
  private moment: PictureMoment = { time: 0, drift: { x: 0, y: 0 } };
  private seen: AbstractMesh[] = [];
  private casters: AbstractMesh[] = [];

  /** `lens` is the camera's; `pressed` draws a thing flat on the ground, for its shadow. */
  constructor(scene: Scene, camera: Camera, lens: PixelLens, pressed: Material) {
    this.scene = scene;
    this.engine = scene.getEngine();
    this.camera = camera;
    this.pressed = pressed;
    this.renderer = new EffectRenderer(this.engine);
    const pass = (name: string, fragmentShader: string, uniforms: string[], samplers: string[], apply: (effect: Effect, targets: Targets) => void) => {
      const wrapper = new EffectWrapper({ engine: this.engine, name, fragmentShader, uniformNames: uniforms, samplerNames: samplers });
      wrapper.onApplyObservable.add(() => {
        if (this.targets && wrapper.effect) apply(wrapper.effect, this.targets);
      });
      return wrapper;
    };
    this.passes = {
      vote: pass("pixel vote", voteThrough(lens), ["across"], ["points", "depths"], (effect, { points, across }) => {
        effect.setTexture("points", points);
        effect.setDepthStencilTexture("depths", points);
        effect.setInt("across", across);
      }),
      finish: pass("pixel finish", FINISH, ["time", "drift"], ["art", "shadows"], (effect, { art, shadows }) => {
        effect.setTexture("art", art);
        effect.setTexture("shadows", shadows);
        effect.setFloat("time", this.moment.time);
        effect.setFloat2("drift", this.moment.drift.x, this.moment.drift.y);
      }),
      show: pass("pixel show", SHOW, ["pixel"], ["picture"], (effect, { picture, size }) => {
        effect.setTexture("picture", picture);
        effect.setInt("pixel", size.pixel);
      }),
    };
  }

  /** Whether the shaders that make the picture have compiled. */
  get isReady(): boolean {
    return Object.values(this.passes).every((pass) => pass.isReady());
  }

  /** Points along an art pixel's side at the size set last. */
  get across(): number {
    return this.targets?.across ?? POINTS_ACROSS[0];
  }

  /** Draws pictures of this size from now on. */
  resize(size: PictureSize): void {
    const now = this.targets?.size;
    if (now && now.columns === size.columns && now.rows === size.rows && now.pixel === size.pixel) return;
    this.drop();
    const across = POINTS_ACROSS.find((each) => size.columns * size.rows * each * each <= MOST_POINTS) ?? 2;
    const points = this.target("pixel points", size, across, true);
    const shadows = this.target("pixel shadows", size, SHADOW_ACROSS, false);
    this.targets = { size, across, points, shadows, art: this.target("pixel art", size, 1, false, Constants.TEXTURETYPE_FLOAT), picture: this.target("pixel picture", size, 1, false) };
    this.list(this.seen, this.casters);
  }

  /** What is in the picture, and which of it throws a shadow. */
  list(seen: AbstractMesh[], casters: AbstractMesh[]): void {
    this.seen = seen;
    this.casters = casters;
    const targets = this.targets;
    if (!targets) return;
    targets.points.renderList = seen;
    targets.shadows.renderList = casters;
    targets.shadows.setMaterialForRendering(casters, this.pressed);
    this.scene.customRenderTargets = [targets.points, targets.shadows];
  }

  /** Draws the scene as it is now, and puts the picture on the canvas. */
  draw(moment: PictureMoment): void {
    this.moment = moment;
    this.scene.render();
    if (!this.targets) return;
    this.renderer.render(this.passes.vote, this.targets.art);
    this.renderer.render(this.passes.finish, this.targets.picture);
    this.engine.setViewport({ x: 0, y: 0, width: 1, height: 1 });
    this.renderer.render(this.passes.show);
  }

  dispose(): void {
    this.drop();
    for (const pass of Object.values(this.passes)) pass.dispose();
    this.renderer.dispose();
  }

  private target(name: string, size: PictureSize, across: number, depth: boolean, type: number = Constants.TEXTURETYPE_UNSIGNED_BYTE): RenderTargetTexture {
    const target = new RenderTargetTexture(name, { width: size.columns * across, height: size.rows * across }, this.scene, {
      generateMipMaps: false,
      generateDepthBuffer: depth,
      type,
      samplingMode: Constants.TEXTURE_NEAREST_SAMPLINGMODE,
    });
    if (depth) target.createDepthStencilTexture(0, false, false, 1, Constants.TEXTUREFORMAT_DEPTH32_FLOAT);
    target.activeCamera = this.camera;
    target.clearColor = new Color4(0, 0, 0, 0);
    target.ignoreCameraViewport = true;
    return target;
  }

  private drop(): void {
    const targets = this.targets;
    this.targets = null;
    this.scene.customRenderTargets = [];
    if (targets) { for (const target of [targets.points, targets.shadows, targets.art, targets.picture]) target.dispose(); }
  }
}
