import type { AbstractEngine } from "@babylonjs/core";
import { PBRMaterial, Scene } from "@babylonjs/core";
import type { EngineFactory } from "../../battle/babylon/babylonCanvas";
import { BabylonCanvas } from "../../battle/babylon/babylonCanvas";
import type { GlowingPiece } from "../../battle/stage/scenery/glowingPieces";
import type { FighterDress } from "../../battle/babylon/babylonFigures";
import { BabylonFigures } from "../../battle/babylon/babylonFigures";
import { BabylonThings } from "../../battle/babylon/babylonThings";
import type { ModelSource } from "../../battle/babylon/modelLibrary";
import { ModelLibrary } from "../../battle/babylon/modelLibrary";
import type { MoveSource } from "../../figures/moves/recordedMove";
import type { Vector3 } from "../../space/vector3";
import type { CampCanvas, CampCanvasMaker, CampEngine, CampPlace, Opening, Ringed, Shaft, Spotlight, Vapour } from "../campEngine";
import type { CampPose } from "../people/campPose";
import type { CampDrawing, CampDrawingMaker } from "./campDrawing";

/** What Babylon draws a camp with. */
export interface CampDrawnBy {
  readonly makeEngine: EngineFactory;
  readonly models: ModelSource;
  readonly drawn: CampDrawingMaker;
}

/** How much of the light on it a thing gives back that is in nobody's hands: silver and gilt right under the light over the loot would glare white. */
const GIVES_BACK = 0.4;

/** Draws camps with Babylon, in the style of this drawing. */
export const babylonCamps = (by: CampDrawnBy): CampCanvasMaker => (canvas) => new BabylonCampCanvas(by.makeEngine(canvas as HTMLCanvasElement), by);

class BabylonCampCanvas extends BabylonCanvas implements CampCanvas {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly moves: MoveSource | undefined;
  private readonly drawn: CampDrawingMaker;

  constructor(engine: AbstractEngine, { models, drawn }: CampDrawnBy) {
    super(engine);
    this.scene = new Scene(engine);
    this.scene.skipPointerMovePicking = true;
    this.library = new ModelLibrary(this.scene, models.read);
    this.moves = models.moves;
    this.drawn = drawn;
  }

  camp(place: CampPlace): CampEngine {
    return new BabylonCamp(this.scene, this.library, this.drawn(this.scene, place), this.moves);
  }

  get aspect(): number {
    return this.engine.getRenderWidth() / this.engine.getRenderHeight();
  }

  override dispose(): void {
    super.dispose(() => this.scene.dispose());
  }
}

/** One camp in a scene: who and what is there, and its drawing, which gives all of it its look. */
export class BabylonCamp implements CampEngine {
  readonly figures: BabylonFigures;
  readonly loose: BabylonFigures;
  readonly things: BabylonThings;
  private readonly drawing: CampDrawing;

  constructor(scene: Scene, library: ModelLibrary, drawing: CampDrawing, moves?: MoveSource) {
    this.drawing = drawing;
    this.figures = new BabylonFigures(scene, library, { dress: drawing.fighters, footSpot: drawing.footSpot, moves });
    this.loose = new BabylonFigures(scene, library, { dress: dimmed(drawing.fighters), moves });
    this.things = new BabylonThings(scene, library, drawing);
  }

  isReady(): boolean {
    this.stand();
    return this.drawing.isReady();
  }

  openGround(openings: readonly Opening[]): void {
    this.drawing.openGround(openings);
  }

  shine(glowing: readonly GlowingPiece[]): void {
    this.drawing.shine(glowing);
  }

  ring(picked: Ringed | null): void {
    this.drawing.ring(picked);
  }

  spotlight(light: Spotlight | null, share?: number): void {
    this.drawing.spotlight(light, share);
  }

  shafts(shafts: readonly Shaft[]): void {
    this.drawing.shafts(shafts);
  }

  vapour(vapour: Vapour | null): void {
    this.drawing.vapour(vapour);
  }

  strike(at: Vector3, wide: number): void {
    this.drawing.strike(at, wide);
  }

  stir(): void {
    this.drawing.stir();
  }

  update(seconds: number): void {
    this.drawing.update(seconds);
  }

  draw(poses: readonly CampPose[]): void {
    this.stand();
    this.drawing.draw({ poses, meshes: [...this.figures.meshes, ...this.loose.meshes] });
  }

  /** Tells the drawing what stands there: once for everything that has come since the last picture, as while a camp loads that is many things. */
  private stand(): void {
    if (this.things.hasChanged()) this.drawing.stand(this.things.drawn, this.things.papers);
  }
}

/** The same dress for what lies about, whoever may have it in their arms later. */
const dimmed = (fighters: FighterDress): FighterDress => ({
  body: (mesh) => fighters.body(mesh),
  held(mesh) {
    fighters.held(mesh);
    if (mesh.material instanceof PBRMaterial) mesh.material.directIntensity = GIVES_BACK;
  },
  made: (mesh) => fighters.held(mesh),
});
