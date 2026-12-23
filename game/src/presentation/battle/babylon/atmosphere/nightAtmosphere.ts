import type { Texture } from "@babylonjs/core";
import type { Board } from "../../../../domain/battle/board";
import type { AtmosphereStage, BoardAtmosphere, Glow } from "./boardAtmosphere";
import { DistantFires } from "./distantFires";
import { DriftingAir } from "./driftingAir";
import { Fires } from "./fires";
import { NightSky } from "./nightSky";
import { gradePicture, NIGHT_GRADE } from "./pictureGrading";
import { flameSpot, softSpot } from "./softSpots";

/** The sky reaches this many board lengths round the camera: inside its far limit (six board lengths), beyond the far fires. */
const SKY_RADIUS = 4;

/** Whether the night is graded with a pass of its own, which adds glow round bright things; a test can leave it out. */
export interface NightOptions {
  readonly bloom: boolean;
}

/**
 * The scene test's night: a sky with the moon, fire, sparks and smoke on the board's lamps and braziers, ash falling,
 * mist on the ground, fires far off, and the picture graded like moonlight and firelight.
 */
export class NightAtmosphere implements BoardAtmosphere {
  private readonly spot: Texture;
  private readonly flame: Texture;
  private readonly sky: NightSky;
  private readonly fires: Fires;
  private readonly air: DriftingAir;
  private readonly farFires: DistantFires;
  private readonly grading: { dispose(): void };

  constructor(stage: AtmosphereStage, options: NightOptions) {
    const { scene, camera, moon } = stage;
    this.spot = softSpot(scene);
    this.flame = flameSpot(scene);
    this.sky = new NightSky(scene, moon);
    this.fires = new Fires(scene, this.spot, this.flame);
    this.air = new DriftingAir(scene, this.spot);
    this.farFires = new DistantFires(scene, this.spot);
    this.grading = gradePicture(scene, camera, NIGHT_GRADE, options.bloom);
  }

  show(board: Board, glows: readonly Glow[]): void {
    this.sky.resize(Math.max(board.width, board.depth) * SKY_RADIUS);
    this.fires.light(glows);
    this.air.fill(board);
    this.farFires.light(board);
  }

  update(seconds: number): void {
    this.sky.update();
    this.fires.update(seconds);
  }

  dispose(): void {
    this.grading.dispose();
    this.farFires.dispose();
    this.air.dispose();
    this.fires.dispose();
    this.sky.dispose();
    this.spot.dispose();
    this.flame.dispose();
  }
}
