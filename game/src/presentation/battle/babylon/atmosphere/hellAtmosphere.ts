import type { DirectionalLight, Scene, Texture } from "@babylonjs/core";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { AtmosphereStage, BoardAtmosphere, Glow } from "./boardAtmosphere";
import { DriftingAir } from "./driftingAir";
import { Fires } from "./fires";
import { HellSmoke } from "./hellSmoke";
import type { Grade } from "./pictureGrading";
import { gradePicture, GRIM_GRADE, HELL_GRADE } from "./pictureGrading";
import { RisingEmbers } from "./risingEmbers";
import { flameSpot, softSpot } from "./softSpots";

/** The smoke reaches this many board lengths round the camera: inside its far limit (six board lengths). */
const SMOKE_RADIUS = 4;
/** What time of day it is on the board. */
export interface HellLight {
  /** How bright the light from above is. */
  readonly fromAbove: number;
  readonly grade: Grade;
  /** Whether ash falls and mist creeps over the ground. */
  readonly ashAndMist: boolean;
}
/** The light from above is strong next to the sky's, so shadows show and whatever stands on the board stands out. */
export const HELL_DAY: HellLight = { fromAbove: 4.2, grade: HELL_GRADE, ashAndMist: false };
/** Hardly any light but the fires' own. */
export const HELL_DUSK: HellLight = { fromAbove: 4, grade: GRIM_GRADE, ashAndMist: true };

/** A board adrift in hell, as the pixel looks show it: smoke lit by far fires on every side, embers rising in the depths round it, and fire on its own lamps and braziers. */
export class HellAtmosphere implements BoardAtmosphere {
  private readonly scene: Scene;
  private readonly light: DirectionalLight;
  private readonly spot: Texture;
  private readonly flame: Texture;
  private readonly smoke: HellSmoke;
  private readonly embers: RisingEmbers;
  private readonly fires: Fires;
  private readonly air: DriftingAir | null;
  private readonly fromAbove: number;
  private readonly grading: { dispose(): void };

  constructor({ scene, camera, moon }: AtmosphereStage, { bloom, light = HELL_DAY }: { readonly bloom: boolean; readonly light?: HellLight }) {
    this.scene = scene;
    this.light = moon;
    this.spot = softSpot(scene);
    this.flame = flameSpot(scene);
    this.smoke = new HellSmoke(scene);
    this.embers = new RisingEmbers(scene, this.spot);
    this.fires = new Fires(scene, this.spot, this.flame);
    this.air = light.ashAndMist ? new DriftingAir(scene, this.spot) : null;
    this.fromAbove = light.fromAbove;
    this.grading = gradePicture(scene, camera, light.grade, bloom);
  }

  show(board: BoardPicture, glows: readonly Glow[]): void {
    this.light.intensity = this.fromAbove;
    this.smoke.resize(Math.max(board.width, board.depth) * SMOKE_RADIUS);
    this.embers.rise(board);
    this.fires.light(glows);
    this.air?.fill(board);
  }

  update(seconds: number, isUnderground: boolean): void {
    this.scene.particlesEnabled = !isUnderground;
    this.smoke.setShown(!isUnderground);
    this.smoke.update(seconds);
    this.fires.update(seconds);
  }

  dispose(): void {
    this.grading.dispose();
    this.air?.dispose();
    this.fires.dispose();
    this.embers.dispose();
    this.smoke.dispose();
    this.spot.dispose();
    this.flame.dispose();
  }
}
