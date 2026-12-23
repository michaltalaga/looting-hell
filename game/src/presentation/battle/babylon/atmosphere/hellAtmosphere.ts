import type { DirectionalLight, Texture } from "@babylonjs/core";
import type { Board } from "../../../../domain/battle/board";
import type { AtmosphereStage, BoardAtmosphere, Glow } from "./boardAtmosphere";
import { Fires } from "./fires";
import { HellSmoke } from "./hellSmoke";
import { gradePicture, HELL_GRADE } from "./pictureGrading";
import { RisingEmbers } from "./risingEmbers";
import { flameSpot, softSpot } from "./softSpots";

/** The smoke reaches this many board lengths round the camera: inside its far limit (six board lengths). */
const SMOKE_RADIUS = 4;
/** How bright the light from above is: strong next to the sky's, so shadows show and whatever stands on the board stands out. */
const LIGHT_FROM_ABOVE = 4.2;

/** A board adrift in hell, as the pixel looks show it: smoke lit by far fires on every side, embers rising past it, and fire on its own lamps and braziers. */
export class HellAtmosphere implements BoardAtmosphere {
  private readonly light: DirectionalLight;
  private readonly spot: Texture;
  private readonly flame: Texture;
  private readonly smoke: HellSmoke;
  private readonly embers: RisingEmbers;
  private readonly fires: Fires;
  private readonly grading: { dispose(): void };

  constructor({ scene, camera, moon }: AtmosphereStage, options: { readonly bloom: boolean }) {
    this.light = moon;
    this.spot = softSpot(scene);
    this.flame = flameSpot(scene);
    this.smoke = new HellSmoke(scene);
    this.embers = new RisingEmbers(scene, this.spot);
    this.fires = new Fires(scene, this.spot, this.flame);
    this.grading = gradePicture(scene, camera, HELL_GRADE, options.bloom);
  }

  show(board: Board, glows: readonly Glow[]): void {
    this.light.intensity = LIGHT_FROM_ABOVE;
    this.smoke.resize(Math.max(board.width, board.depth) * SMOKE_RADIUS);
    this.embers.rise(board);
    this.fires.light(glows);
  }

  update(seconds: number): void {
    this.smoke.update(seconds);
    this.fires.update(seconds);
  }

  dispose(): void {
    this.grading.dispose();
    this.fires.dispose();
    this.embers.dispose();
    this.smoke.dispose();
    this.spot.dispose();
    this.flame.dispose();
  }
}
