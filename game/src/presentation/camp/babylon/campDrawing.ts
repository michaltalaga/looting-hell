import type { AbstractMesh, Mesh, Scene } from "@babylonjs/core";
import type { FighterDress } from "../../battle/babylon/babylonFigures";
import type { ThingDress } from "../../battle/babylon/babylonThings";
import { Vector3 } from "../../space/vector3";
import type { CampPlace, CampShow } from "../campEngine";
import type { CampPose } from "../people/campPose";

/** The way the sunlight goes in the camp, whatever draws it: a low sun, behind the left shoulder of a viewer who comes in. */
export const SUNLIGHT = new Vector3(0.62, -0.72, 0.5);

/** How one way of drawing makes the camp's things look, each dressed once as its model loads. */
export interface CampDress extends ThingDress {
  /** Fighters, and what they hold. */
  readonly fighters: FighterDress;
  /** The spot of shadow laid under each fighter; null where their shadows fall by themselves. */
  readonly footSpot: Mesh | null;
}

/** Everybody as they are drawn now: how each holds their body, and all that they and what they hold are drawn with. */
export interface BandDrawn {
  readonly poses: readonly CampPose[];
  readonly meshes: readonly Mesh[];
}

/**
 * One way of drawing the camp, such as ordinary 3D or pixel art: its ground, light, fires, air and rings. What stands
 * where, and who does what, is the stage's, the same whatever draws it.
 */
export interface CampDrawing extends CampDress, CampShow {
  /** Called whenever what stands still in the camp has changed: the things that throw a shadow, and the sheets of paper on them, too thin for one. */
  stand(still: readonly AbstractMesh[], paper: readonly AbstractMesh[]): void;
  /** Draws the camp as the viewer sees it. */
  draw(band: BandDrawn): void;
}

export type CampDrawingMaker = (scene: Scene, place: CampPlace) => CampDrawing;
