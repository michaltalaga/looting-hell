import { Color4, Constants, EffectRenderer, EffectWrapper, RenderTargetTexture } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, Camera, Effect, Scene, ShaderMaterial } from "@babylonjs/core";
import type { PixelBeyond } from "./pixelBeyond";
import { FINISH_UNIFORMS, finishBefore } from "./pixelFinish";
import type { PixelLens } from "./pixelLens";
import { KIND, KIND_WORTH, LINE_WORTH, POINT_GLSL, SHADOW_ACROSS } from "./pixelShaders";
import type { PixelTouch, Surroundings } from "./touches/pixelTouch";
import { readBy } from "./touches/pixelTouch";

/** Points along an art pixel's side: more read shapes truer, but there must not be more than this many in all, or a frame costs too much. */
const POINTS_ACROSS = [4, 3, 2] as const;
const FEWEST_ACROSS = 2;
const MOST_POINTS = 5_200_000;
const MOST_IN_PIXEL = 16;
/** An art pixel belongs to something standing on the ground once this share of its points does. */
const SOLID_SHARE = 0.44;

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
${POINT_GLSL}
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
  gl_FragColor = vec4(colour, float(kindOf(at[best]) * ${KIND_WORTH} + (isLine(at[best]) ? ${LINE_WORTH} : 0)) + ${depthGlsl});
}`;

/** Every art pixel as a square of the canvas's own pixels, all the same size. */
const SHOW = `
uniform sampler2D picture;
uniform int pixel;
void main() { gl_FragColor = texelFetch(picture, ivec2(gl_FragCoord.xy) / pixel, 0); }`;

/** What changes from picture to picture, beside where its camera stands and what its lamps light. */
export interface PictureMoment {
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
  private moment: PictureMoment = { isUnderground: false, isNightAround: false };
  private seen: AbstractMesh[] = [];
  private casters: AbstractMesh[] = [];

  /** `lens` is the camera's; `pressed` draws a thing flat on the ground, for its shadow; `beyond` is what is seen where nothing stands; `touches` are laid over the finished picture. */
  constructor(scene: Scene, around: Surroundings, { lens, pressed, beyond, touches }: { readonly lens: PixelLens; readonly pressed: ShaderMaterial; readonly beyond: PixelBeyond; readonly touches: readonly PixelTouch[] }) {
    this.scene = scene;
    this.engine = scene.getEngine();
    this.camera = around.camera.camera;
    this.pressed = pressed;
    this.renderer = new EffectRenderer(this.engine);
    const pass = (name: string, fragmentShader: string, uniforms: string[], samplers: string[], apply: (effect: Effect, targets: Targets) => void) => {
      const wrapper = new EffectWrapper({ engine: this.engine, name, fragmentShader, uniformNames: uniforms, samplerNames: samplers });
      wrapper.onApplyObservable.add(() => {
        if (this.targets && wrapper.effect) apply(wrapper.effect, this.targets);
      });
      return wrapper;
    };
    const given = readBy(touches);
    this.passes = {
      vote: pass("pixel vote", voteThrough(lens), ["across"], ["points", "depths"], (effect, { points, across }) => {
        effect.setTexture("points", points);
        effect.setDepthStencilTexture("depths", points);
        effect.setInt("across", across);
      }),
      finish: pass("pixel finish", finishBefore(beyond, touches), [...FINISH_UNIFORMS, ...given.flatMap(({ uniforms }) => uniforms)], ["art", "shadows"], (effect, { art, shadows }) => {
        effect.setTexture("art", art);
        effect.setTexture("shadows", shadows);
        const { camera: { drift }, light: { time } } = around;
        effect.setFloat("time", time);
        effect.setFloat2("drift", drift.x, drift.y);
        effect.setFloat("underground", this.moment.isUnderground ? 1 : 0);
        effect.setFloat("night", this.moment.isNightAround ? 1 : 0);
        for (const each of given) each.give(effect, around);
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
