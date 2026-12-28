import type { AbstractMesh } from "@babylonjs/core";
import { Color3, Color4, DirectionalLight, HemisphericLight, PBRMaterial, PointLight, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import { HellSmoke } from "../../battle/babylon/atmosphere/hellSmoke";
import { gradePicture, GRIM_GRADE } from "../../battle/babylon/atmosphere/pictureGrading";
import { softSpot } from "../../battle/babylon/atmosphere/softSpots";
import { BloodView } from "../../battle/babylon/blood/bloodView";
import { engineVector } from "../../battle/babylon/engineSpace";
import type { FighterLight } from "../../battle/babylon/fighterLight";
import type { Spot } from "../../space/vector3";
import type { CampPlace, Opening, Ringed, Shaft, Spotlight, Vapour } from "../campEngine";
import { fillAir } from "./campAir";
import type { CampDrawing, CampDrawingMaker, CampDress } from "./campDrawing";
import { SUNLIGHT } from "./campDrawing";
import { Clods } from "./dust";
import { EyeCamera } from "./eyeCamera";
import type { OpenableGround } from "./groundOpenings";
import { LightShafts, softShaft } from "./lightShaft";
import { PickedRing } from "./rings";
import { roadGround } from "./roadGround";
import type { SmoothStyle } from "./smoothDress";
import { smoothDress } from "./smoothDress";
import { SoftDust } from "./softDust";
import { softVapour, VapourSheet } from "./vapour";

/** The light: a cold sky, the sun, the fire in the gate and the lamps where the band is. */
const SKY = { colour: "#8d8796", ground: "#4a2a20", strength: 0.95 } as const;
const SUN = { colour: "#e8cfb0", strength: 4.2 } as const;
/** The glow from the gate's throat falls on its lips and on the road from its mouth: from this high over the throat's end and this far before it, in metres. The throat itself is painted lit. */
const GATE_GLOW = { colour: "#ff3a1c", strength: 55, reach: 16, from: new Vector3(0, 1.8, -15) } as const;
const LAMP = { colour: "#ff9a4a", strength: 160, reach: 26 } as const;
/** A light held over somebody reaches this far, in metres; of the other lights, this much is left once all else is as dark as it gets. */
const HELD_LIGHT_REACH = 9;
const LEFT = { sky: 0.12, sun: 0.05, gate: 0.22, fighters: 0.14 } as const;
/** Haze, red from the fires, that takes over with distance. */
const HAZE = { colour: "#5a2418", thickness: 0.0085 } as const;
/** The dusk of the grim battlefields, a little lighter: here the player looks for people, not at a fight. */
const CAMP_GRADE = { ...GRIM_GRADE, exposure: 2.6 } as const;
/** The smoke all round is this far off, in metres: inside the camera's far limit. */
const SMOKE_RADIUS = 300;
/** Where embers blow from, off the end of the gate's throat, in metres. */
const EMBERS_FROM = new Vector3(0, 3, -10);
/** What stands still casts its shadow once: the shadows' picture is this many points across, and this dark. */
const SHADOWS = { size: 4096, light: 0.25, bias: 0.002, normalBias: 0.03, reach: 70 } as const;

/** While something that casts a shadow moves, the shadows are drawn anew this many times a second. */
const SHADOWS_FOLLOW = 15;

/** The camp's lights. */
interface Lights {
  readonly sky: HemisphericLight;
  readonly sun: DirectionalLight;
  readonly gate: PointLight;
  readonly lamp: PointLight;
}

/** The camp in ordinary 3D, at dusk, lit by the gate's fire. */
export const smoothCamp = (style: SmoothStyle): CampDrawingMaker => (scene, place) => new SmoothCamp(scene, place, style);

class SmoothCamp implements CampDrawing {
  readonly fighters: FighterLight;
  readonly footSpot: CampDress["footSpot"];
  readonly still: CampDress["still"];
  readonly paper: CampDress["paper"];
  private readonly scene: Scene;
  private readonly eye: EyeCamera;
  private readonly smoke: HellSmoke;
  private readonly shadows: ShadowGenerator;
  private readonly picked: PickedRing;
  private readonly lights: Lights;
  private readonly ground: readonly OpenableGround[];
  private readonly lampAt: Vector3;
  private readonly daylight: number;
  private readonly falling: LightShafts;
  private readonly rising: VapourSheet;
  private readonly clods = new Clods();
  private readonly flying: BloodView;
  private readonly dust: SoftDust;
  /** Whether something has moved since its shadow was drawn, and how long ago that was, in seconds. */
  private stirred = false;
  private sinceShadows = 0;

  constructor(scene: Scene, { plan, lamp, throat, viewer, daylight = 1 }: CampPlace, style: SmoothStyle) {
    this.scene = scene;
    this.eye = new EyeCamera(scene, viewer);
    const { camera } = this.eye;
    scene.activeCamera = camera;
    scene.clearColor = Color4.FromColor3(Color3.FromHexString(HAZE.colour).toLinearSpace(), 1);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = HAZE.thickness;
    scene.fogColor = Color3.FromHexString(HAZE.colour).toLinearSpace();
    gradePicture(scene, camera, { ...CAMP_GRADE, squares: style.squares }, true);
    this.lampAt = engineVector(lamp);
    this.daylight = daylight;
    this.lights = this.light(engineVector(throat), this.lampAt.clone());
    this.shadows = stillShadows(this.lights.sun);
    this.smoke = new HellSmoke(scene);
    this.smoke.resize(SMOKE_RADIUS);
    this.ground = roadGround(scene, plan);
    const spot = softSpot(scene);
    fillAir(scene, spot, engineVector(throat).add(EMBERS_FROM));
    ({ fighters: this.fighters, footSpot: this.footSpot, still: this.still, paper: this.paper } = smoothDress(scene, camera, spot, style));
    this.picked = new PickedRing(scene);
    this.falling = new LightShafts(scene, viewer, softShaft(scene));
    this.rising = new VapourSheet(scene, viewer, softVapour(scene));
    this.rising.mesh.alphaIndex = this.falling.mesh.alphaIndex;
    this.flying = new BloodView(scene);
    this.dust = new SoftDust(scene, spot);
  }

  isReady(): boolean {
    this.eye.follow();
    return this.scene.isReady();
  }

  /** The shadows of what stands still are drawn again only when something else stands there. */
  stand(still: readonly AbstractMesh[]): void {
    const map = this.shadows.getShadowMap();
    if (!map) return;
    map.renderList = [...still];
    map.resetRefreshCounter();
    // Whether a material reads shadows is settled when it is compiled, by whether anything cast one then.
    for (const material of this.scene.materials) if (material instanceof PBRMaterial) material.markAsDirty(PBRMaterial.LightDirtyFlag);
  }

  openGround(openings: readonly Opening[]): void {
    for (const layer of this.ground) layer.open(openings);
  }

  ring(picked: Ringed | null): void {
    this.picked.show(picked);
  }

  spotlight(light: Spotlight | null, share = 1): void {
    const held = light ? share : 0;
    const left = (least: number) => 1 - held * (light?.dark ?? 0) * (1 - least);
    const { sky, sun, gate, lamp } = this.lights;
    sky.intensity = SKY.strength * this.daylight * left(LEFT.sky);
    sun.intensity = SUN.strength * this.daylight * left(LEFT.sun);
    gate.intensity = GATE_GLOW.strength * left(LEFT.gate);
    this.fighters.dim(left(LEFT.fighters));
    // It dies down where it hangs before it burns up where it is held: on its way at full strength it would flare on whoever it passed.
    const isHeld = light !== null && held > 0.5;
    lamp.position.copyFrom(isHeld ? engineVector(light.on.add(light.from)) : this.lampAt);
    lamp.intensity = LAMP.strength * (isHeld ? light.strength : 1) * Math.abs(2 * held - 1);
    lamp.range = isHeld ? HELD_LIGHT_REACH : LAMP.reach;
  }

  shafts(shafts: readonly Shaft[]): void {
    this.falling.show(shafts);
  }

  vapour(vapour: Vapour | null): void {
    this.rising.show(vapour);
  }

  strike(at: Spot, wide: number): void {
    this.clods.strike(at, wide);
    this.dust.strike(engineVector(at), wide);
  }

  stir(): void {
    this.stirred = true;
  }

  update(seconds: number): void {
    this.smoke.update(seconds);
    this.clods.update(seconds);
    this.sinceShadows += seconds;
    if (!this.stirred || this.sinceShadows < 1 / SHADOWS_FOLLOW) return;
    this.stirred = false;
    this.sinceShadows = 0;
    this.shadows.getShadowMap()?.resetRefreshCounter();
  }

  draw(): void {
    this.eye.follow();
    this.flying.draw(this.clods);
    this.scene.render();
  }

  private light(throat: Vector3, lamp: Vector3): Lights {
    const sky = new HemisphericLight("camp sky", new Vector3(0, 1, -0.3), this.scene);
    sky.diffuse = Color3.FromHexString(SKY.colour);
    sky.groundColor = Color3.FromHexString(SKY.ground);
    sky.intensity = SKY.strength * this.daylight;
    const sun = new DirectionalLight("camp sun", engineVector(SUNLIGHT.normalize()), this.scene);
    sun.diffuse = Color3.FromHexString(SUN.colour);
    sun.intensity = SUN.strength * this.daylight;
    return { sky, sun, gate: this.fire("camp gate glow", throat.add(GATE_GLOW.from), GATE_GLOW), lamp: this.fire("camp lamp", lamp, LAMP) };
  }

  private fire(name: string, at: Vector3, { colour, strength, reach }: { readonly colour: string; readonly strength: number; readonly reach: number }): PointLight {
    const light = new PointLight(name, at, this.scene);
    light.diffuse = Color3.FromHexString(colour);
    light.intensity = strength;
    light.range = reach;
    return light;
  }
}

function stillShadows(sun: DirectionalLight): ShadowGenerator {
  const { size, light, bias, normalBias, reach } = SHADOWS;
  sun.position = sun.direction.scale(-reach);
  const shadows = new ShadowGenerator(size, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = bias;
  shadows.normalBias = normalBias;
  shadows.darkness = light;
  const map = shadows.getShadowMap();
  if (map) map.refreshRate = 0;
  return shadows;
}
