import type { AbstractMesh, Mesh, Scene, TargetCamera, Vector3 } from "@babylonjs/core";
import type { FighterDress } from "../../battle/babylon/fighterCrowd";
import type { RoadPlan } from "../road/roadPlan";
import type { CampBand } from "./campBand";

/** How one way of drawing makes the camp's things look, each dressed once as its model loads. */
export interface CampDress {
  /** Fighters, and what they hold. */
  readonly fighters: FighterDress;
  /** The spot of shadow laid under each fighter; null where their shadows fall by themselves. */
  readonly footSpot: Mesh | null;
  /** A thing that stands still: a building, scenery, a bed. */
  readonly still: (mesh: Mesh) => void;
  /** Pale sheets of paper with a picture on them, cut out along its edge. */
  readonly paper: (mesh: Mesh) => void;
}

/** What a ring goes round: where it stands, and how wide the ring is, in metres. */
export interface Ringed {
  readonly at: Vector3;
  readonly ring: number;
}

/** What a camp's drawing is told of the place. */
export interface CampPlace {
  readonly plan: RoadPlan;
  /** Where the lamp burns where the band gathers. */
  readonly lamp: Vector3;
  /** Where the fire burns in the gate's throat. */
  readonly throat: Vector3;
  /** How much of the camp's daylight there is, from 0 to 1, so that the lamp and the fires stand out; all of it when left out. */
  readonly daylight?: number;
  /** The eye the camp is seen through. */
  readonly viewer: TargetCamera;
}

/**
 * One way of drawing the camp, such as ordinary 3D or pixel art: its ground, light, fires, air and rings. What stands
 * where, and who does what, is the stage's, the same whatever draws it.
 */
export interface CampDrawing extends CampDress {
  /** Whether everything needed to draw the camp, such as its shaders, is ready; asking has them made, for things as they are now. */
  isReady(): boolean;
  /** Called whenever what stands still in the camp has changed: the things that throw a shadow, and the sheets of paper on them, too thin for one. */
  stand(still: readonly AbstractMesh[], paper: readonly AbstractMesh[]): void;
  /** Draws a ring round what is picked and round what is pointed at, and no others. */
  ring(picked: Ringed | null, pointed: Ringed | null): void;
  /** Moves its fires, its smoke and its light on by so many seconds. */
  update(seconds: number): void;
  /** Draws the camp as the viewer sees it. */
  draw(band: CampBand): void;
}

export type CampDrawingMaker = (scene: Scene, place: CampPlace) => CampDrawing;
