// Quality presets (Low / Medium / High / Ultra) and an automatic mode that
// starts from a guess based on the graphics card, then steps down when the
// frame rate drops and tries one step up when there is headroom.

import {
  AbstractEngine,
  AbstractMesh,
  ArcRotateCamera,
  Color4,
  ColorCurves,
  DefaultRenderingPipeline,
  DepthOfFieldEffectBlurLevel,
  ImageProcessingConfiguration,
  RenderTargetTexture,
  SSAO2RenderingPipeline,
  Scene,
  ShadowGenerator,
  Texture,
} from "@babylonjs/core";
import type { Atmosphere } from "./atmosphere";

export const LEVEL_NAMES = ["Low", "Medium", "High", "Ultra"] as const;

/** Most pixels any preset renders: 2560×1440. Beyond that, sharper costs far more than it shows. */
const MAX_RENDER_PIXELS = 2560 * 1440;

interface QualitySettings {
  /** Render resolution relative to CSS pixels; -1 means the screen's native resolution. */
  resolution: number;
  /** Moon shadow filtering. One map covers the whole battlefield (it is small), so no cascades. */
  shadows: "none" | "low" | "medium" | "soft";
  shadowSize: number;
  /** Shadows cast by brazier light (cube shadow maps, expensive). */
  torchShadows: number;
  /** 0 off, 1 normal, 2 high-quality ambient occlusion. */
  ssao: 0 | 1 | 2;
  /** Whether to use the post-processing pipeline at all. */
  post: boolean;
  bloom: boolean;
  msaa: number;
  fxaa: boolean;
  grain: boolean;
  sharpen: boolean;
  chromatic: boolean;
  dof: boolean;
  particles: number;
  mist: boolean;
  allTorchLights: boolean;
  anisotropy: number;
}

const PRESETS: QualitySettings[] = [
  {
    resolution: 0.6,
    shadows: "none",
    shadowSize: 0,
    torchShadows: 0,
    ssao: 0,
    post: false,
    bloom: false,
    msaa: 1,
    fxaa: false,
    grain: false,
    sharpen: false,
    chromatic: false,
    dof: false,
    particles: 0.35,
    mist: false,
    allTorchLights: false,
    anisotropy: 2,
  },
  {
    resolution: 0.85,
    shadows: "low",
    shadowSize: 2048,
    torchShadows: 0,
    ssao: 0,
    post: true,
    bloom: true,
    msaa: 1,
    fxaa: true,
    grain: false,
    sharpen: false,
    chromatic: false,
    dof: false,
    particles: 0.6,
    mist: true,
    allTorchLights: true,
    anisotropy: 4,
  },
  {
    resolution: 1,
    shadows: "medium",
    shadowSize: 2048,
    torchShadows: 0,
    ssao: 1,
    post: true,
    bloom: true,
    msaa: 2,
    fxaa: true,
    grain: true,
    sharpen: true,
    chromatic: false,
    dof: false,
    particles: 1,
    mist: true,
    allTorchLights: true,
    anisotropy: 8,
  },
  {
    resolution: -1,
    shadows: "soft",
    shadowSize: 4096,
    torchShadows: 1,
    ssao: 2,
    post: true,
    bloom: true,
    msaa: 4,
    fxaa: false,
    grain: true,
    sharpen: true,
    chromatic: true,
    dof: true,
    particles: 1.3,
    mist: true,
    allTorchLights: true,
    anisotropy: 16,
  },
];

/** First guess from the GPU name. Auto mode corrects it from the measured frame rate. */
export function guessLevel(gpuInfo: string): number {
  const s = gpuInfo.toLowerCase();
  if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(s)) return 0;
  if (/nvidia|geforce|rtx|radeon rx|amd|apple/.test(s)) return 2;
  return 1;
}

const DOWNGRADE_FPS = 45;
const UPGRADE_FPS = 58;

export class Quality {
  mode: "auto" | "manual" = "auto";
  level: number;
  readonly guess: number;
  onChange: () => void = () => {};

  /** Every shadow caster, and whether it moves. */
  private casters = new Map<AbstractMesh, boolean>();
  private torchShadow: ShadowGenerator | null = null;
  private shadowGens: ShadowGenerator[] = [];
  private pipeline: DefaultRenderingPipeline | null = null;
  private ssao: SSAO2RenderingPipeline | null = null;
  private cooldown = 0;
  private samples: number[] = [];
  private sampleTimer = 0;
  private stableTime = 0;
  /** Lowest level that proved too slow in auto mode; auto never climbs to it again. */
  private ceiling = PRESETS.length;

  constructor(
    private engine: AbstractEngine,
    private scene: Scene,
    private camera: ArcRotateCamera,
    private atmo: Atmosphere,
    private textures: Texture[],
    receivers: AbstractMesh[],
    gpuInfo: string,
  ) {
    for (const m of receivers) m.receiveShadows = true;
    this.guess = guessLevel(gpuInfo);
    this.level = this.guess;

    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.6;
    ip.contrast = 1.25;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 2.4;
    ip.vignetteColor = new Color4(0, 0, 0, 0);
    const curves = new ColorCurves();
    curves.globalSaturation = -12;
    curves.shadowsHue = 215;
    curves.shadowsDensity = 35;
    curves.shadowsSaturation = 30;
    curves.highlightsHue = 32;
    curves.highlightsDensity = 25;
    curves.highlightsSaturation = 20;
    ip.colorCurvesEnabled = true;
    ip.colorCurves = curves;
  }

  get settings(): QualitySettings {
    return PRESETS[this.level];
  }

  /** Moving casters (fighters) only go into the moon's map, which is redrawn every frame. */
  addCaster(m: AbstractMesh, moving = false): void {
    this.casters.set(m, moving);
    m.receiveShadows = true;
    for (const g of this.shadowGens) this.attachCaster(g, m, moving);
  }

  removeCaster(m: AbstractMesh): void {
    this.casters.delete(m);
    for (const g of this.shadowGens) g.removeShadowCaster(m, false);
  }

  private attachCaster(g: ShadowGenerator, m: AbstractMesh, moving: boolean): void {
    const once = g === this.torchShadow;
    if (once && moving) return;
    g.addShadowCaster(m, false);
    if (once) g.getShadowMap()?.resetRefreshCounter();
  }

  /**
   * Render-resolution scale for a preset, capped at MAX_RENDER_PIXELS so a 4K
   * screen doesn't quadruple the GPU's work.
   */
  private renderScale(s: QualitySettings): number {
    const wanted = s.resolution < 0 ? Math.min(window.devicePixelRatio || 1, 2) : s.resolution;
    const canvas = this.engine.getRenderingCanvas();
    const cssPixels = Math.max(1, (canvas?.clientWidth ?? 1) * (canvas?.clientHeight ?? 1));
    return Math.min(wanted, Math.sqrt(MAX_RENDER_PIXELS / cssPixels));
  }

  /** Call after the window resizes: the pixel cap depends on the canvas size. */
  updateResolution(): void {
    this.engine.setHardwareScalingLevel(1 / this.renderScale(PRESETS[this.level]));
  }

  setAuto(): void {
    this.mode = "auto";
    this.ceiling = PRESETS.length;
    this.apply(this.guess);
  }

  setManual(level: number): void {
    this.mode = "manual";
    this.apply(level);
  }

  apply(level: number): void {
    this.level = Math.max(0, Math.min(PRESETS.length - 1, level));
    const s = PRESETS[this.level];

    this.updateResolution();
    for (const t of this.textures) t.anisotropicFilteringLevel = s.anisotropy;
    this.atmo.torches.forEach((t, i) => t.light.setEnabled(s.allTorchLights || i % 2 === 0 || i === this.atmo.torches.length - 1));
    this.atmo.setParticleScale(s.particles);
    this.atmo.setMist(s.mist);
    this.buildShadows(s);
    this.buildPipelines(s);

    // Shader compiles and pipeline rebuilds stall a few frames; don't judge the frame rate during that.
    this.cooldown = 3;
    this.samples = [];
    this.stableTime = 0;
    this.onChange();
  }

  private buildShadows(s: QualitySettings): void {
    for (const g of this.shadowGens) g.dispose();
    this.shadowGens = [];
    const moon = this.atmo.moon;
    // Cascaded shadows are not used: on WebGPU they reserve 9 of the 16 values a
    // shader may pass between stages, and with normal-mapped PBR plus fog that
    // overflows. The battlefield is small enough for one map to stay sharp.
    if (s.shadows !== "none") {
      const g = new ShadowGenerator(s.shadowSize, moon);
      if (s.shadows === "soft") {
        // Contact-hardening: sharp where a wall meets the ground, soft further away.
        g.useContactHardeningShadow = true;
        g.contactHardeningLightSizeUVRatio = 0.04;
        g.filteringQuality = ShadowGenerator.QUALITY_HIGH;
      } else {
        g.usePercentageCloserFiltering = true;
        g.filteringQuality = s.shadows === "medium" ? ShadowGenerator.QUALITY_MEDIUM : ShadowGenerator.QUALITY_LOW;
      }
      g.bias = 0.0015;
      g.normalBias = 0.015;
      moon.autoCalcShadowZBounds = true;
      this.shadowGens.push(g);
    }
    // The brazier in the plaza casts shadows on Ultra. A point light's shadow is six
    // renders of the scene, so it is drawn once, from the walls only (they never move).
    this.torchShadow = null;
    if (s.torchShadows > 0) {
      const g = new ShadowGenerator(1024, this.atmo.shadowTorch.light);
      g.usePoissonSampling = true;
      g.bias = 0.005;
      g.getShadowMap()!.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
      this.torchShadow = g;
      this.shadowGens.push(g);
    }
    for (const g of this.shadowGens) for (const [m, moving] of this.casters) this.attachCaster(g, m, moving);
  }

  private buildPipelines(s: QualitySettings): void {
    this.ssao?.dispose();
    this.ssao = null;
    this.pipeline?.dispose();
    this.pipeline = null;
    const cams = [this.camera];
    const scene = this.scene;
    // Disposing the effects leaves their extra scene passes running (the geometry
    // buffer for SSAO, the depth map for depth of field). Turn them off; the new
    // effects below switch on whatever they need.
    scene.disableGeometryBufferRenderer();
    scene.disableDepthRenderer(this.camera);

    if (s.ssao > 0) {
      const hi = s.ssao === 2;
      // forceGeometryBuffer: the pre-pass alternative adds outputs to every material's
      // vertex shader, and with cascaded shadows that exceeds WebGPU's limit of 16.
      const ssao = new SSAO2RenderingPipeline("ssao", scene, { ssaoRatio: hi ? 0.75 : 0.5, blurRatio: hi ? 1 : 0.5 }, cams, true);
      ssao.radius = 1.1;
      ssao.totalStrength = 1.3;
      ssao.base = 0.08;
      ssao.samples = hi ? 16 : 8;
      ssao.maxZ = 90;
      ssao.minZAspect = 0.5;
      ssao.expensiveBlur = hi;
      this.ssao = ssao;
    }

    if (!s.post) {
      // Tone mapping and grading happen inside the materials instead: no extra full-screen pass.
      scene.imageProcessingConfiguration.applyByPostProcess = false;
      return;
    }
    const p = new DefaultRenderingPipeline("post", true, scene, cams);
    p.samples = s.msaa;
    p.fxaaEnabled = s.fxaa;
    p.imageProcessingEnabled = true;
    p.bloomEnabled = s.bloom;
    p.bloomThreshold = 0.8;
    p.bloomWeight = 0.4;
    p.bloomKernel = 64;
    p.bloomScale = 0.5;
    p.grainEnabled = s.grain;
    if (s.grain) {
      p.grain.intensity = 6;
      p.grain.animated = true;
    }
    p.sharpenEnabled = s.sharpen;
    if (s.sharpen) p.sharpen.edgeAmount = 0.25;
    p.chromaticAberrationEnabled = s.chromatic;
    if (s.chromatic) {
      p.chromaticAberration.aberrationAmount = 8;
      p.chromaticAberration.radialIntensity = 0.8;
    }
    if (s.dof) {
      p.depthOfFieldBlurLevel = DepthOfFieldEffectBlurLevel.Low;
      p.depthOfFieldEnabled = true;
      p.depthOfField.focalLength = 55;
      p.depthOfField.fStop = 5.6;
      p.depthOfField.focusDistance = this.camera.radius * 1000;
    }
    this.pipeline = p;
  }

  update(dt: number): void {
    if (this.pipeline?.depthOfFieldEnabled) this.pipeline.depthOfField.focusDistance = this.camera.radius * 1000;
    if (this.mode !== "auto" || document.hidden) return;

    this.cooldown -= dt;
    if (this.cooldown > 0) return;

    this.sampleTimer += dt;
    if (this.sampleTimer < 0.25) return;
    this.sampleTimer = 0;
    this.samples.push(this.engine.getFps());
    if (this.samples.length > 12) this.samples.shift();
    if (this.samples.length < 12) return;

    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    if (avg < DOWNGRADE_FPS && this.level > 0) {
      this.ceiling = this.level;
      this.apply(this.level - 1);
      return;
    }
    if (avg >= UPGRADE_FPS && this.level + 1 < this.ceiling) {
      this.stableTime += 0.25;
      if (this.stableTime >= 5) this.apply(this.level + 1);
    } else {
      this.stableTime = 0;
    }
  }
}
