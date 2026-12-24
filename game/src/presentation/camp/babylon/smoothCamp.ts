import { Color3, Color4, DirectionalLight, HemisphericLight, PBRMaterial, PointLight, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import { HellSmoke } from "../../battle/babylon/atmosphere/hellSmoke";
import { gradePicture, GRIM_GRADE } from "../../battle/babylon/atmosphere/pictureGrading";
import { softSpot } from "../../battle/babylon/atmosphere/softSpots";
import { fillAir } from "./campAir";
import type { CampDrawing, CampDrawingMaker, CampDress, CampPlace, Ringed } from "./campDrawing";
import { lickingFlames, THROAT_FIRE } from "./campFlames";
import { Rings } from "./rings";
import { roadGround } from "./roadGround";
import { smoothDress } from "./smoothDress";

/** The light: a cold sky, a low sun behind the viewer's shoulder, the fire in the gate and the lamps where the band is. */
const SKY = { colour: "#8d8796", ground: "#4a2a20", strength: 0.95 } as const;
const SUN = { way: new Vector3(0.62, -0.72, 0.5), colour: "#e8cfb0", strength: 4.2 } as const;
/** The gate's fire lights the road from this high over its throat and this far before it, in metres. */
const GATE_FIRE = { colour: "#ff6a26", strength: 2600, reach: 75, from: new Vector3(0, 5, -7.6) } as const;
const LAMP = { colour: "#ff9a4a", strength: 160, reach: 26 } as const;
/** Haze, red from the fires, that takes over with distance. */
const HAZE = { colour: "#5a2418", thickness: 0.0085 } as const;
/** The dusk of the grim battlefields, a little lighter: here the player looks for people, not at a fight. */
const CAMP_GRADE = { ...GRIM_GRADE, exposure: 2.6 } as const;
/** The smoke all round is this far off, in metres: inside the camera's far limit. */
const SMOKE_RADIUS = 300;
/** Where embers blow from, off the fire in the gate's throat, in metres. */
const EMBERS_FROM = new Vector3(0, 3, -4);
/** What stands still casts its shadow once: the shadows' picture is this many points across, and this dark. */
const SHADOWS = { size: 4096, light: 0.25, bias: 0.002, normalBias: 0.03, reach: 70 } as const;

/** The camp in ordinary 3D, at dusk, lit by the gate's fire. */
export const smoothCamp: CampDrawingMaker = (scene, place) => new SmoothCamp(scene, place);

class SmoothCamp implements CampDrawing {
  readonly fighters: CampDress["fighters"];
  readonly footSpot: CampDress["footSpot"];
  readonly still: CampDress["still"];
  readonly paper: CampDress["paper"];
  private readonly scene: Scene;
  private readonly smoke: HellSmoke;
  private readonly burn: (seconds: number) => void;
  private readonly shadows: ShadowGenerator;
  private readonly rings: Rings;

  constructor(scene: Scene, { plan, lamp, throat, viewer }: CampPlace) {
    this.scene = scene;
    scene.activeCamera = viewer;
    scene.clearColor = Color4.FromColor3(Color3.FromHexString(HAZE.colour).toLinearSpace(), 1);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = HAZE.thickness;
    scene.fogColor = Color3.FromHexString(HAZE.colour).toLinearSpace();
    gradePicture(scene, viewer, CAMP_GRADE, true);
    this.shadows = stillShadows(this.light(throat, lamp));
    this.smoke = new HellSmoke(scene);
    this.smoke.resize(SMOKE_RADIUS);
    roadGround(scene, plan);
    this.burn = lickingFlames(scene, throat, THROAT_FIRE);
    const spot = softSpot(scene);
    fillAir(scene, spot, throat.add(EMBERS_FROM));
    ({ fighters: this.fighters, footSpot: this.footSpot, still: this.still, paper: this.paper } = smoothDress(scene, viewer, spot));
    this.rings = new Rings(scene);
  }

  isReady(): boolean {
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

  ring(picked: Ringed | null, pointed: Ringed | null): void {
    this.rings.show(picked, pointed);
  }

  update(seconds: number): void {
    this.smoke.update(seconds);
    this.burn(seconds);
  }

  draw(): void {
    this.scene.render();
  }

  private light(throat: Vector3, lamp: Vector3): DirectionalLight {
    const sky = new HemisphericLight("camp sky", new Vector3(0, 1, -0.3), this.scene);
    sky.diffuse = Color3.FromHexString(SKY.colour);
    sky.groundColor = Color3.FromHexString(SKY.ground);
    sky.intensity = SKY.strength;
    const sun = new DirectionalLight("camp sun", SUN.way.normalizeToNew(), this.scene);
    sun.diffuse = Color3.FromHexString(SUN.colour);
    sun.intensity = SUN.strength;
    this.fire("camp gate fire", throat.add(GATE_FIRE.from), GATE_FIRE);
    this.fire("camp lamp", lamp, LAMP);
    return sun;
  }

  private fire(name: string, at: Vector3, { colour, strength, reach }: { readonly colour: string; readonly strength: number; readonly reach: number }): void {
    const light = new PointLight(name, at, this.scene);
    light.diffuse = Color3.FromHexString(colour);
    light.intensity = strength;
    light.range = reach;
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
