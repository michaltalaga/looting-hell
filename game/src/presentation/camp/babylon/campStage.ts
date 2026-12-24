import { Color3, Color4, DirectionalLight, HemisphericLight, PBRMaterial, PointLight, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { Texture } from "@babylonjs/core";
import { HellSmoke } from "../../battle/babylon/atmosphere/hellSmoke";
import { gradePicture, GRIM_GRADE } from "../../battle/babylon/atmosphere/pictureGrading";
import { litForTheViewer, surroundings } from "../../battle/babylon/fighterLight";
import type { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { CampSceneModel } from "../campScene";
import { arrangeBand } from "../road/arrangeBand";
import type { CampLook } from "../road/campLook";
import { missionBoardOf } from "../road/gathering";
import type { GroundPoint, Standing } from "../road/ground";
import { POSES } from "../road/poses";
import type { RoadPlan } from "../road/roadPlan";
import { fillAir } from "./campAir";
import { CampBand } from "./campBand";
import type { CastMember } from "./campBand";
import { lickingFlames, THROAT_FIRE } from "./campFlames";
import { CampModels, pointAt } from "./campModels";
import { MissionSheets } from "./missionSheets";
import { Rings } from "./rings";
import { RoadCamera } from "./roadCamera";
import { roadGround } from "./roadGround";

/** The light: a cold sky, a low sun behind the viewer's shoulder, the fire in the gate and the lamps where the band is. */
const SKY = { colour: "#8d8796", ground: "#4a2a20", strength: 0.95 } as const;
const SUN = { way: new Vector3(0.62, -0.72, 0.5), colour: "#e8cfb0", strength: 4.2 } as const;
const GATE_FIRE = { colour: "#ff6a26", strength: 2600, reach: 75, high: 5, before: 5 } as const;
const LAMP = { colour: "#ff9a4a", strength: 160, reach: 26 } as const;
/** Haze, red from the fires, that takes over with distance. */
const HAZE = { colour: "#5a2418", thickness: 0.0085 } as const;
/** The dusk of the grim battlefields, a little lighter: here the player looks for people, not at a fight. */
const CAMP_GRADE = { ...GRIM_GRADE, exposure: 2.6 } as const;
/** The smoke all round is this far off, in metres: inside the camera's far limit. */
const SMOKE_RADIUS = 300;
/** What stands still casts its shadow once: the shadows' picture is this many points across, and this dark. */
const SHADOWS = { size: 4096, light: 0.25, bias: 0.002, normalBias: 0.03, reach: 70 } as const;
/** How far behind the gate's threshold its fire burns, in metres. */
const THROAT = 2.6;
/** A fighter is as tall as this to the pointer, in metres, and lower when not on their feet. */
const TALL = { standing: 1.85, low: 1.25, lying: 0.75 } as const;
const LOW: ReadonlySet<string> = new Set(["crouch", "tend", "sit", "sit-talk"]);

/** Where a fighter is in the camp, and how tall they are there, in metres. */
export interface FighterPlace {
  readonly id: string;
  readonly foot: Vector3;
  readonly tall: number;
}

/** Who is where in the camp, and the beds put out. */
export interface Settled {
  readonly places: readonly FighterPlace[];
  readonly band: readonly CastMember[];
  readonly beds: readonly Standing[];
}

/** Everything drawn of a camp laid out one way. */
export class CampStage {
  readonly plan: RoadPlan;
  readonly camera: RoadCamera;
  readonly models: CampModels;
  readonly band: CampBand;
  readonly rings: Rings;
  /** The missions' sheets, on the board where the band gathers; null where there is none. */
  readonly sheets: MissionSheets | null;
  private readonly scene: Scene;
  private readonly smoke: HellSmoke;
  private readonly burn: (seconds: number) => void;
  private readonly shadows: ShadowGenerator;
  private shadowsStale = true;

  constructor(scene: Scene, plan: RoadPlan, look: CampLook, library: ModelLibrary, spot: Texture, changed: () => void) {
    this.scene = scene;
    this.plan = plan;
    this.camera = new RoadCamera(scene, plan);
    scene.activeCamera = this.camera.camera;
    scene.clearColor = Color4.FromColor3(Color3.FromHexString(HAZE.colour).toLinearSpace(), 1);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = HAZE.thickness;
    scene.fogColor = Color3.FromHexString(HAZE.colour).toLinearSpace();
    gradePicture(scene, this.camera.camera, CAMP_GRADE, true);
    const sun = this.light(look, plan);
    this.shadows = stillShadows(sun);
    this.smoke = new HellSmoke(scene);
    this.smoke.resize(SMOKE_RADIUS);
    roadGround(scene, plan);
    const mouth = pointAt({ x: plan.gate.x, z: plan.gate.z + THROAT }, plan.heightAt(plan.gate));
    this.burn = lickingFlames(scene, mouth, THROAT_FIRE);
    fillAir(scene, spot, mouth.add(new Vector3(0, 3, -4)));
    this.models = new CampModels(scene, library, surroundings(scene), () => {
      this.shadowsStale = true;
      changed();
    });
    this.band = new CampBand(scene, library, litForTheViewer(scene, this.camera.camera), spot);
    this.rings = new Rings(scene);
    const board = missionBoardOf(look.gathering);
    this.sheets = board ? new MissionSheets(scene, board, plan.heightAt(board)) : null;
    this.furnish(look);
  }

  get loading(): boolean {
    return this.models.loading || this.band.loading;
  }

  /** Finds everyone something to do, and says where each is and how tall they stand there. */
  settle(model: CampSceneModel, look: CampLook, plan: RoadPlan): Settled {
    const lively = model.buildings.flatMap(({ id, level, status }) => {
      const plot = plan.plots.find((candidate) => candidate.id === id);
      const standing = status === "building" ? level - 1 : level;
      return plot && standing > 0 ? [{ plot, level: standing, life: look.lifeAt(id) }] : [];
    });
    const { fighters, beds } = arrangeBand(model.band.map((fighter) => ({ ...fighter, leads: fighter.figure.leader })), look.gathering, lively);
    const recruitOf = new Map(model.band.map(({ id, recruitId }) => [id, recruitId]));
    const places = fighters.map(({ id, x, z, doing }) => ({ id, foot: pointAt({ x, z }, plan.heightAt({ x, z }) + POSES[doing].raised), tall: doing === "lie" ? TALL.lying : LOW.has(doing) ? TALL.low : TALL.standing }));
    const band = fighters.flatMap(({ id, doing, ...at }) => {
      const figure = look.figureOf(recruitOf.get(id) ?? "");
      return figure ? [{ id, figure, pose: POSES[doing], ...at, height: plan.heightAt(at) }] : [];
    });
    return { band, places, beds };
  }

  /** Moves everything on by so many seconds; says whether the viewer moved. */
  update(seconds: number, aspect: number): boolean {
    this.smoke.update(seconds);
    this.burn(seconds);
    this.band.update(seconds);
    // Once for everything that came since the last frame: while the camp loads, that is many things.
    if (this.shadowsStale) this.castShadows();
    return this.camera.update(seconds, aspect);
  }

  private light({ gathering }: CampLook, plan: RoadPlan): DirectionalLight {
    const sky = new HemisphericLight("camp sky", new Vector3(0, 1, -0.3), this.scene);
    sky.diffuse = Color3.FromHexString(SKY.colour);
    sky.groundColor = Color3.FromHexString(SKY.ground);
    sky.intensity = SKY.strength;
    const sun = new DirectionalLight("camp sun", SUN.way.normalizeToNew(), this.scene);
    sun.diffuse = Color3.FromHexString(SUN.colour);
    sun.intensity = SUN.strength;
    const { gate } = plan;
    this.fire("camp gate fire", pointAt({ x: gate.x, z: gate.z - GATE_FIRE.before }, plan.heightAt(gate) + GATE_FIRE.high), GATE_FIRE);
    this.fire("camp lamp", pointAt(gathering.lamp, plan.heightAt(gathering.lamp) + gathering.lamp.high), LAMP);
    return sun;
  }

  private fire(name: string, at: Vector3, { colour, strength, reach }: { readonly colour: string; readonly strength: number; readonly reach: number }): void {
    const light = new PointLight(name, at, this.scene);
    light.diffuse = Color3.FromHexString(colour);
    light.intensity = strength;
    light.range = reach;
  }

  /** Puts down what every camp has and what stands where this band gathers. */
  private furnish({ gathering, roadside, models, sceneryModel }: CampLook): void {
    const on = (at: GroundPoint) => this.plan.heightAt(at);
    this.models.place("gate", { ...this.plan.gate, model: models.gate, height: on(this.plan.gate) });
    this.models.place("bridge", { ...this.plan.bridge, model: models.bridge, height: 0 });
    [...gathering.scenery, ...roadside].forEach(({ model, x, z, turn, scale }, index) => {
      this.models.place(`scenery ${index}`, { x, z, turn, ...(scale === undefined ? {} : { scale }), model: sceneryModel(model), height: on({ x, z }) });
    });
  }

  /** The shadows of what stands still are drawn again only when something else stands there. */
  private castShadows(): void {
    this.shadowsStale = false;
    const map = this.shadows.getShadowMap();
    if (!map) return;
    map.renderList = [...this.models.casters];
    map.resetRefreshCounter();
    // Whether a material reads shadows is settled when it is compiled, by whether anything cast one then.
    for (const material of this.scene.materials) if (material instanceof PBRMaterial) material.markAsDirty(PBRMaterial.LightDirtyFlag);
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
