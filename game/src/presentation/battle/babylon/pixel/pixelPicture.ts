import { Color4, Constants, EffectRenderer, EffectWrapper, RenderTargetTexture } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, Camera, Effect, Scene, ShaderMaterial } from "@babylonjs/core";
import type { PixelBeyond } from "./pixelBeyond";
import type { PixelLens } from "./pixelLens";
import { ART_GLSL, KIND, KIND_WORTH, OKLAB_GLSL, SHADOW_ACROSS } from "./pixelShaders";

/** Points along an art pixel's side: more read shapes truer, but there must not be more than this many in all, or a frame costs too much. */
const POINTS_ACROSS = [4, 3, 2] as const;
const FEWEST_ACROSS = 2;
const MOST_POINTS = 5_200_000;
const MOST_IN_PIXEL = 16;
/** An art pixel belongs to something standing on the ground once this share of its points does. */
const SOLID_SHARE = 0.44;
/** Metres between an art pixel and a nearer one beside it that make an inner edge, and that part two things. */
const FOLD_GAP = 0.09;
const APART_GAP = 0.4;
/** A surface may slope this many times more from one art pixel to the next than it did before and still have no fold: each pixel's depth is that of one of its points. */
const SLOPE_SLACK = 2;

/** What is seen round a cellar: its red, green and blue. */
const UNDERGROUND = [0.03, 0.02, 0.025] as const;

/** The size of the picture, in art pixels, and how big each is on the canvas, in the canvas's own pixels. */
export interface PictureSize {
  readonly columns: number;
  readonly rows: number;
  readonly pixel: number;
}

/** As many points as there may be; but the fewest where an art pixel is as small as the canvas's own, as in a page zoomed far out, where nobody could tell shapes read any truer. */
export function pointsAcross({ columns, rows, pixel }: PictureSize): number {
  if (pixel === 1) return FEWEST_ACROSS;
  return POINTS_ACROSS.find((each) => columns * rows * each * each <= MOST_POINTS) ?? FEWEST_ACROSS;
}

/** Each art pixel takes the commonest colour of its points, and that point's depth and kind; but scenery, whose fine shades would have another point win at every step of the viewer, takes the mean of its own points. */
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
  vec3 colour = at[best].rgb;
  if (!alike && kindOf(at[best]) == ${KIND.scenery}) {
    vec4 all = vec4(0.0);
    for (int i = 0; i < ${MOST_IN_PIXEL}; i++) {
      if (i >= count) break;
      if (kindOf(at[i]) == ${KIND.scenery}) all += vec4(at[i].rgb, 1.0);
    }
    colour = all.rgb / all.a;
  }
  gl_FragColor = vec4(colour, float(kindOf(at[best]) * ${KIND_WORTH}) + ${depthGlsl});
}`;

/** Outlines round what stands on the ground, folds inside it, shadows on the ground, and what lies beyond the board. */
const finishBefore = ({ colourGlsl }: PixelBeyond): string => `
uniform sampler2D art;
uniform sampler2D shadows;
uniform float time;
uniform vec2 drift;
uniform float underground;
uniform float night;
const vec4 DARK = vec4(${UNDERGROUND.map((share) => share.toFixed(3)).join(", ")}, 1.0);
${OKLAB_GLSL}
${ART_GLSL}
bool body(int kind) { return kind == ${KIND.scenery} || kind == ${KIND.figure}; }
vec3 outlined(vec3 srgb) { vec3 l = toLab(srgb); return fromLab(vec3(min(l.x * 0.36, 0.25), l.yz * 0.55)); }
${colourGlsl}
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
  float shown = 1.0;
  if (body(kind)) {
    if (gap > ${APART_GAP.toFixed(2)}) c = outlined(beside.rgb);
    else if (gap > ${FOLD_GAP.toFixed(2)}) { vec3 l = toLab(c); c = fromLab(vec3(l.x * 0.62, l.yz * 0.9)); }
  } else if (kind != ${KIND.glow}) {
    if (nearest < depth + 0.12 || (kind == ${KIND.none} && nearest < 9000.0)) c = outlined(beside.rgb);
    else if (kind == ${KIND.none}) { vec4 far = underground > 0.5 ? DARK : beyond(p, slab); c = far.rgb; shown = far.a; }
    else if (kind == ${KIND.ground}) {
      float dark = 0.0;
      for (int i = 0; i < ${SHADOW_ACROSS * SHADOW_ACROSS}; i++) dark += texelFetch(shadows, p * ${SHADOW_ACROSS} + ivec2(i % ${SHADOW_ACROSS}, i / ${SHADOW_ACROSS}), 0).r;
      if (dark > ${(SHADOW_ACROSS * SHADOW_ACROSS) / 2 - 0.5}) { vec3 l = toLab(c); c = fromLab(vec3(l.x * 0.74, l.y * 0.8 + 0.012, l.z * 0.7 - 0.012)); }
    }
  }
  gl_FragColor = vec4(c, shown);
}`;

/** Every art pixel as a square of the canvas's own pixels, all the same size. */
const SHOW = `
uniform sampler2D picture;
uniform int pixel;
void main() { gl_FragColor = texelFetch(picture, ivec2(gl_FragCoord.xy) / pixel, 0); }`;

/** What changes from picture to picture. */
export interface PictureMoment {
  readonly time: number;
  /** How far the smoke beyond the board has moved with the camera, in art pixels. */
  readonly drift: { readonly x: number; readonly y: number };
  /** Whether it is of a cellar, with nothing but the dark round it. */
  readonly isUnderground: boolean;
  /** Whether what lies round it is the night on earth, and no hell. */
  readonly isNightAround: boolean;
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
 * Turns the scene into pixel art: it is drawn several points to an art pixel, each art pixel takes one colour of
 * them, outlines and shadows are added pixel by pixel, and the picture goes on the canvas in whole squares.
 */
export class PixelPicture {
  private readonly scene: Scene;
  private readonly engine: AbstractEngine;
  private readonly camera: Camera;
  private readonly pressed: ShaderMaterial;
  private readonly renderer: EffectRenderer;
  private readonly passes: Record<"vote" | "finish" | "show", EffectWrapper>;
  private targets: Targets | null = null;
  private moment: PictureMoment = { time: 0, drift: { x: 0, y: 0 }, isUnderground: false, isNightAround: false };
  private seen: AbstractMesh[] = [];
  private casters: AbstractMesh[] = [];

  /** `lens` is the camera's; `pressed` draws a thing flat on the ground, for its shadow; `beyond` is what is seen where nothing stands. */
  constructor(scene: Scene, camera: Camera, lens: PixelLens, pressed: ShaderMaterial, beyond: PixelBeyond) {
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
      finish: pass("pixel finish", finishBefore(beyond), ["time", "drift", "underground", "night"], ["art", "shadows"], (effect, { art, shadows }) => {
        effect.setTexture("art", art);
        effect.setTexture("shadows", shadows);
        effect.setFloat("time", this.moment.time);
        effect.setFloat2("drift", this.moment.drift.x, this.moment.drift.y);
        effect.setFloat("underground", this.moment.isUnderground ? 1 : 0);
        effect.setFloat("night", this.moment.isNightAround ? 1 : 0);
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
    const across = pointsAcross(size);
    const points = this.target("pixel points", size, across, true);
    const shadows = this.target("pixel shadows", size, SHADOW_ACROSS, false);
    const art = this.target("pixel art", size, 1, false, Constants.TEXTURETYPE_FLOAT);
    this.targets = { size, across, points, shadows, art, picture: this.target("pixel picture", size, 1, false) };
    // Shadows are drawn after the points, and need to know by then how deep lies what each art pixel shows.
    points.onAfterUnbindObservable.add(() => this.renderer.render(this.passes.vote, art));
    this.pressed.setTexture("art", art);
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
