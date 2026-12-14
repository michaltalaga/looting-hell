// Night-time atmosphere: moon, ambient light, fog colour, sky, braziers with
// flickering fire, smoke, embers, falling ash, ground mist and distant fires.

import {
  ClusteredLightContainer,
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  ParticleSystem,
  PointLight,
  Scene,
  StandardMaterial,
  Texture,
  Vector3,
} from "@babylonjs/core";
import type { StreetResult } from "./street";

export const FOG_COLOR = new Color3(0.055, 0.06, 0.075);
/** Direction the moonlight travels: from high in the north toward the viewer. */
export const MOON_DIR = new Vector3(0.35, -0.42, -0.84).normalize();
const WIND = new Vector3(0.35, 0, 0.12);

export interface Torch {
  light: PointLight;
  base: number;
  phase: number;
  origin: Vector3;
}

interface Scaled {
  ps: ParticleSystem;
  rate: number;
}

function blobTexture(scene: Scene): Texture {
  const size = 64;
  const dt = new DynamicTexture("blob", { width: size, height: size }, scene, true);
  const ctx = dt.getContext() as unknown as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  dt.update();
  dt.hasAlpha = true;
  return dt;
}

/** A soft upright teardrop: stacked additively, these read as tongues of flame. */
function flameTexture(scene: Scene): Texture {
  const w = 64;
  const h = 128;
  const dt = new DynamicTexture("flame", { width: w, height: h }, scene, true);
  const ctx = dt.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h * 0.6);
  ctx.scale(1, 1.6);
  const g = ctx.createRadialGradient(0, 4, 0, 0, 0, w / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  dt.update();
  dt.hasAlpha = true;
  return dt;
}

export class Atmosphere {
  readonly moon: DirectionalLight;
  readonly hemi: HemisphericLight;
  readonly torches: Torch[] = [];
  readonly flash: PointLight;
  /** The plaza brazier: kept out of the light cluster so it can cast shadows on Ultra. */
  readonly shadowTorch: Torch;
  /** All other point lights, rendered as one "light" so materials stay under the per-shader light limit. */
  readonly cluster: ClusteredLightContainer | null = null;
  readonly blob: Texture;
  private flame: Texture;
  private scaled: Scaled[] = [];
  private mist: ParticleSystem;
  private time = 0;
  private flashLevel = 0;

  constructor(
    private scene: Scene,
    street: StreetResult,
  ) {
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.022;
    scene.fogColor = FOG_COLOR;
    scene.clearColor = new Color4(FOG_COLOR.r, FOG_COLOR.g, FOG_COLOR.b, 1);
    scene.ambientColor = new Color3(0, 0, 0);

    this.blob = blobTexture(scene);
    this.flame = flameTexture(scene);

    this.hemi = new HemisphericLight("ambient", new Vector3(0, 1, 0), scene);
    this.hemi.intensity = 0.4;
    this.hemi.diffuse = new Color3(0.42, 0.48, 0.66);
    this.hemi.groundColor = new Color3(0.12, 0.09, 0.07);
    this.hemi.specular = Color3.Black();

    this.moon = new DirectionalLight("moon", MOON_DIR.clone(), scene);
    this.moon.intensity = 1.9;
    this.moon.diffuse = new Color3(0.58, 0.68, 1.0);
    this.moon.specular = new Color3(0.4, 0.48, 0.7);
    this.moon.position = MOON_DIR.scale(-60);

    this.buildSky();

    // Braziers along the street.
    const coalMat = new PBRMaterial("coals", scene);
    coalMat.albedoColor = Color3.Black();
    coalMat.emissiveColor = new Color3(1, 0.32, 0.07);
    coalMat.emissiveIntensity = 5;
    const coal = MeshBuilder.CreateCylinder("coal", { height: 0.08, diameter: 0.74, tessellation: 14 }, scene);
    coal.material = coalMat;
    coal.isPickable = false;
    street.brazierSpots.forEach((p, i) => {
      const inst = i === 0 ? coal : coal.createInstance(`coal${i}`);
      inst.position.set(p.x, 1.16, p.z);
      this.addFire(new Vector3(p.x, 1.18, p.z), 1, 26, i);
    });
    // A fire burning inside a house: light spills through the door.
    this.addFire(street.interiorFire.add(new Vector3(0, 0.1, 0)), 1.7, 40, 99);

    this.flash = new PointLight("muzzleFlash", new Vector3(0, -50, 0), scene);
    this.flash.diffuse = new Color3(1, 0.78, 0.45);
    this.flash.specular = new Color3(1, 0.8, 0.5);
    this.flash.intensity = 0;
    this.flash.range = 12;

    // WebGPU allows only about 8 lights per material. Clustered lighting packs the
    // braziers and the muzzle flash into a single light that can hold many.
    this.shadowTorch = this.torches[2];
    const clusterable = [...this.torches.map((t) => t.light), this.flash].filter(
      (l) => l !== this.shadowTorch.light && ClusteredLightContainer.IsLightSupported(l),
    );
    if (clusterable.length > 1) {
      const cluster = new ClusteredLightContainer("torchCluster", clusterable, scene);
      cluster.maxRange = 20;
      this.cluster = cluster;
    }

    this.addAsh();
    this.mist = this.addMist();
    for (const p of street.glowSpots) this.addDistantFire(p);
  }

  private buildSky(): void {
    const scene = this.scene;
    const sky = MeshBuilder.CreateSphere("sky", { diameter: 600, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
    const tex = new DynamicTexture("skyGradient", { width: 8, height: 512 }, scene, false);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    // Symmetric around the horizon, so the sphere's UV orientation doesn't matter.
    g.addColorStop(0, "#020307");
    g.addColorStop(0.36, "#080a12");
    g.addColorStop(0.46, "#1c1411");
    g.addColorStop(0.5, "#0e0f13");
    g.addColorStop(0.54, "#1c1411");
    g.addColorStop(0.64, "#080a12");
    g.addColorStop(1, "#020307");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 512);
    tex.update();
    const mat = new StandardMaterial("skyMat", scene);
    mat.emissiveTexture = tex;
    mat.diffuseColor = Color3.Black();
    mat.specularColor = Color3.Black();
    mat.disableLighting = true;
    mat.fogEnabled = false;
    mat.backFaceCulling = false;
    sky.material = mat;
    sky.infiniteDistance = true;
    sky.isPickable = false;
    sky.applyFog = false;

    // The moon: a bright disc with a halo, placed where the moonlight comes from.
    const moonTex = new DynamicTexture("moonTex", { width: 128, height: 128 }, scene, true);
    const mctx = moonTex.getContext() as unknown as CanvasRenderingContext2D;
    const mg = mctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    mg.addColorStop(0, "rgba(255,255,255,1)");
    mg.addColorStop(0.16, "rgba(255,255,255,1)");
    mg.addColorStop(0.19, "rgba(255,255,255,0.35)");
    mg.addColorStop(0.45, "rgba(255,255,255,0.08)");
    mg.addColorStop(1, "rgba(255,255,255,0)");
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 128, 128);
    moonTex.update();
    moonTex.hasAlpha = true;
    const moonMat = new StandardMaterial("moonMat", scene);
    moonMat.emissiveTexture = moonTex;
    moonMat.opacityTexture = moonTex;
    moonMat.emissiveColor = new Color3(1.4, 1.5, 1.7);
    moonMat.disableLighting = true;
    moonMat.fogEnabled = false;
    const moonDisc = MeshBuilder.CreatePlane("moonDisc", { size: 70 }, scene);
    moonDisc.material = moonMat;
    moonDisc.billboardMode = Mesh.BILLBOARDMODE_ALL;
    moonDisc.position = MOON_DIR.scale(-280);
    moonDisc.infiniteDistance = true;
    moonDisc.isPickable = false;
  }

  private register(ps: ParticleSystem, rate: number): ParticleSystem {
    ps.emitRate = rate;
    ps.particleTexture = this.blob;
    this.scaled.push({ ps, rate });
    return ps;
  }

  private addFire(origin: Vector3, scale: number, lightIntensity: number, phase: number): void {
    const scene = this.scene;
    const light = new PointLight(`torch${phase}`, origin.add(new Vector3(0, 0.5 * scale, 0)), scene);
    light.diffuse = new Color3(1, 0.55, 0.22);
    light.specular = new Color3(1, 0.6, 0.3);
    light.range = 18;
    light.intensity = lightIntensity;
    this.torches.push({ light, base: lightIntensity, phase: phase * 1.7, origin: light.position.clone() });

    const fire = this.register(new ParticleSystem(`fire${phase}`, Math.ceil(220 * scale), scene), 120 * scale);
    fire.particleTexture = this.flame;
    fire.emitter = origin.clone();
    fire.minEmitBox = new Vector3(-0.2 * scale, 0, -0.2 * scale);
    fire.maxEmitBox = new Vector3(0.2 * scale, 0.05, 0.2 * scale);
    fire.addColorGradient(0, new Color4(1.9, 1.3, 0.55, 0));
    fire.addColorGradient(0.12, new Color4(1.9, 1.2, 0.45, 0.9));
    fire.addColorGradient(0.45, new Color4(1.6, 0.6, 0.12, 0.7));
    fire.addColorGradient(1, new Color4(0.4, 0.05, 0, 0));
    fire.addSizeGradient(0, 0.3 * scale, 0.42 * scale);
    fire.addSizeGradient(0.5, 0.26 * scale, 0.36 * scale);
    fire.addSizeGradient(1, 0.08 * scale);
    fire.minLifeTime = 0.3;
    fire.maxLifeTime = 0.65;
    fire.direction1 = new Vector3(-0.15, 1, -0.15);
    fire.direction2 = new Vector3(0.15, 1, 0.15);
    fire.minEmitPower = 0.6;
    fire.maxEmitPower = 1.3;
    fire.gravity = new Vector3(WIND.x * 0.5, 1.4, WIND.z * 0.5);
    fire.blendMode = ParticleSystem.BLENDMODE_ADD;
    fire.start();

    const embers = this.register(new ParticleSystem(`embers${phase}`, Math.ceil(70 * scale), scene), 14 * scale);
    embers.emitter = origin.clone();
    embers.minEmitBox = new Vector3(-0.2, 0, -0.2);
    embers.maxEmitBox = new Vector3(0.2, 0.1, 0.2);
    embers.color1 = new Color4(3.0, 1.4, 0.4, 1);
    embers.color2 = new Color4(2.5, 0.8, 0.2, 1);
    embers.colorDead = new Color4(1, 0.2, 0, 0);
    embers.minSize = 0.025;
    embers.maxSize = 0.055;
    embers.minLifeTime = 1;
    embers.maxLifeTime = 2.6;
    embers.direction1 = new Vector3(-0.6, 1, -0.6);
    embers.direction2 = new Vector3(0.6, 1, 0.6);
    embers.minEmitPower = 0.6;
    embers.maxEmitPower = 1.6;
    embers.gravity = new Vector3(WIND.x * 0.8, 0.45, WIND.z * 0.8);
    embers.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    embers.blendMode = ParticleSystem.BLENDMODE_ADD;
    embers.start();

    const smoke = this.register(new ParticleSystem(`smoke${phase}`, Math.ceil(60 * scale), scene), 8 * scale);
    smoke.emitter = origin.add(new Vector3(0, 0.6 * scale, 0));
    smoke.minEmitBox = new Vector3(-0.15, 0, -0.15);
    smoke.maxEmitBox = new Vector3(0.15, 0.1, 0.15);
    smoke.addColorGradient(0, new Color4(0.13, 0.11, 0.1, 0));
    smoke.addColorGradient(0.15, new Color4(0.12, 0.11, 0.1, 0.32));
    smoke.addColorGradient(1, new Color4(0.06, 0.06, 0.06, 0));
    smoke.addSizeGradient(0, 0.4 * scale);
    smoke.addSizeGradient(1, 2.4 * scale);
    smoke.minLifeTime = 3;
    smoke.maxLifeTime = 5.5;
    smoke.direction1 = new Vector3(-0.1, 1, -0.1);
    smoke.direction2 = new Vector3(0.1, 1, 0.1);
    smoke.minEmitPower = 0.4;
    smoke.maxEmitPower = 0.8;
    smoke.gravity = new Vector3(WIND.x, 0.25, WIND.z);
    smoke.minInitialRotation = 0;
    smoke.maxInitialRotation = Math.PI * 2;
    smoke.minAngularSpeed = -0.4;
    smoke.maxAngularSpeed = 0.4;
    smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    smoke.start();
  }

  private addAsh(): void {
    const ash = this.register(new ParticleSystem("ash", 4500, this.scene), 190);
    ash.emitter = new Vector3(0, 12, 0);
    ash.minEmitBox = new Vector3(-30, 0, -20);
    ash.maxEmitBox = new Vector3(30, 4, 20);
    ash.color1 = new Color4(0.78, 0.75, 0.72, 0.85);
    ash.color2 = new Color4(0.55, 0.53, 0.5, 0.7);
    ash.colorDead = new Color4(0.5, 0.5, 0.5, 0);
    ash.minSize = 0.02;
    ash.maxSize = 0.055;
    ash.minLifeTime = 14;
    ash.maxLifeTime = 20;
    ash.direction1 = new Vector3(-0.15, -1, -0.15);
    ash.direction2 = new Vector3(0.15, -1, 0.15);
    ash.minEmitPower = 0.25;
    ash.maxEmitPower = 0.5;
    ash.gravity = new Vector3(WIND.x, -0.12, WIND.z);
    ash.minAngularSpeed = -3;
    ash.maxAngularSpeed = 3;
    ash.preWarmCycles = 300;
    ash.preWarmStepOffset = 10;
    ash.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ash.start();
  }

  private addMist(): ParticleSystem {
    const mist = this.register(new ParticleSystem("mist", 260, this.scene), 10);
    mist.emitter = new Vector3(0, 0.35, 0);
    mist.minEmitBox = new Vector3(-28, 0, -13);
    mist.maxEmitBox = new Vector3(28, 0.8, 13);
    mist.addColorGradient(0, new Color4(0.45, 0.5, 0.62, 0));
    mist.addColorGradient(0.3, new Color4(0.45, 0.5, 0.62, 0.055));
    mist.addColorGradient(0.7, new Color4(0.4, 0.45, 0.56, 0.05));
    mist.addColorGradient(1, new Color4(0.35, 0.4, 0.5, 0));
    mist.minSize = 5;
    mist.maxSize = 10;
    mist.minLifeTime = 18;
    mist.maxLifeTime = 26;
    mist.direction1 = new Vector3(-0.2, 0.01, -0.1);
    mist.direction2 = new Vector3(0.2, 0.04, 0.1);
    mist.minEmitPower = 0.1;
    mist.maxEmitPower = 0.3;
    mist.gravity = new Vector3(WIND.x * 0.4, 0, WIND.z * 0.4);
    mist.minInitialRotation = 0;
    mist.maxInitialRotation = Math.PI * 2;
    mist.minAngularSpeed = -0.05;
    mist.maxAngularSpeed = 0.05;
    mist.preWarmCycles = 300;
    mist.preWarmStepOffset = 8;
    mist.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    mist.start();
    return mist;
  }

  private addDistantFire(p: Vector3): void {
    const scene = this.scene;
    const glowMat = new StandardMaterial(`glow-${p.x}-${p.z}`, scene);
    glowMat.emissiveTexture = this.blob;
    glowMat.opacityTexture = this.blob;
    glowMat.emissiveColor = new Color3(2.2, 0.8, 0.25);
    glowMat.disableLighting = true;
    glowMat.fogEnabled = false;
    glowMat.alphaMode = 1; // ALPHA_ADD
    const glow = MeshBuilder.CreatePlane(`glow-${p.x}-${p.z}`, { size: 9 }, scene);
    glow.material = glowMat;
    glow.position = p.clone();
    glow.billboardMode = Mesh.BILLBOARDMODE_ALL;
    glow.isPickable = false;

    const column = this.register(new ParticleSystem(`column-${p.x}-${p.z}`, 120, scene), 5);
    column.emitter = p.add(new Vector3(0, 6, 0));
    column.minEmitBox = new Vector3(-2, 0, -2);
    column.maxEmitBox = new Vector3(2, 1, 2);
    column.addColorGradient(0, new Color4(0.3, 0.13, 0.06, 0));
    column.addColorGradient(0.1, new Color4(0.26, 0.12, 0.06, 0.4));
    column.addColorGradient(1, new Color4(0.06, 0.06, 0.07, 0));
    column.addSizeGradient(0, 4);
    column.addSizeGradient(1, 14);
    column.minLifeTime = 14;
    column.maxLifeTime = 20;
    column.direction1 = new Vector3(-0.1, 1, -0.1);
    column.direction2 = new Vector3(0.1, 1, 0.1);
    column.minEmitPower = 1;
    column.maxEmitPower = 2;
    column.gravity = new Vector3(WIND.x * 1.5, 0.3, WIND.z * 1.5);
    column.minInitialRotation = 0;
    column.maxInitialRotation = Math.PI * 2;
    column.preWarmCycles = 200;
    column.preWarmStepOffset = 10;
    column.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    column.start();
  }

  /** Multiplies how many particles every system emits (quality presets). */
  setParticleScale(k: number): void {
    for (const s of this.scaled) s.ps.emitRate = s.rate * k;
  }

  setMist(on: boolean): void {
    if (on && !this.mist.isStarted()) this.mist.start();
    if (!on && this.mist.isStarted()) this.mist.stop();
  }

  triggerFlash(at: Vector3, strength: number): void {
    this.flash.position.copyFrom(at);
    this.flashLevel = strength;
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    for (const torch of this.torches) {
      const p = torch.phase;
      const n = Math.sin(t * 11 + p) * 0.5 + Math.sin(t * 23.7 + p * 2.1) * 0.3 + Math.sin(t * 5.3 + p * 0.7) * 0.2;
      torch.light.intensity = torch.base * (0.86 + 0.14 * n);
      // The shadow-casting brazier keeps still: its shadow map is drawn only once.
      if (torch === this.shadowTorch) continue;
      torch.light.position.set(
        torch.origin.x + Math.sin(t * 7 + p) * 0.04,
        torch.origin.y + n * 0.05,
        torch.origin.z + Math.cos(t * 6 + p) * 0.04,
      );
    }
    this.flash.intensity = this.flashLevel;
    this.flashLevel *= Math.exp(-dt * 26);
  }
}
