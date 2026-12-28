import type { AbstractMesh, Mesh, Scene } from "@babylonjs/core";
import type { FighterDress } from "../../battle/babylon/babylonFigures";
import type { Eye } from "../../space/eye";
import { Vector3 } from "../../space/vector3";
import type { CampPose } from "../people/campPose";
import type { GroundPoint } from "../road/ground";
import type { RoadPlan } from "../road/roadPlan";
import { pointAt } from "../road/thing";
import type { Opening } from "./groundOpenings";

/** The way the sunlight goes in the camp, whatever draws it: a low sun, behind the left shoulder of a viewer who comes in. */
export const SUNLIGHT = new Vector3(0.62, -0.72, 0.5);

/** A light held over somebody while the rest of the place goes dark. */
export interface Spotlight {
  /** The middle of what it falls on: its light lies all round this. */
  readonly on: Vector3;
  /** Where it hangs from there, in metres. */
  readonly from: Vector3;
  /** How bright it burns: 1 is as bright as the lamp where the band gathers. */
  readonly strength: number;
  /** How dark all else is, from 0, as it always is, to 1. */
  readonly dark: number;
}

/** A shaft of light that falls on somebody: on which spot, how much of it is seen, from 0 to 1, and for how many seconds it has been falling. */
export interface Shaft {
  readonly at: Vector3;
  readonly share: number;
  readonly lasted: number;
}

/** Vapour that comes off a body: from where to where the body lies, and how much of it is over, from 0 to 1. */
export interface Vapour {
  readonly off: readonly [Vector3, Vector3];
  readonly share: number;
}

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
  /** Its colour once picked, where that isn't the one of whatever is the player's. */
  readonly colour?: string;
}

/** Everybody as they are drawn now: how each holds their body, and all that they and what they hold are drawn with. */
export interface BandDrawn {
  readonly poses: readonly CampPose[];
  readonly meshes: readonly Mesh[];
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
  /** The eye the camp is seen through, wherever it is now. */
  readonly viewer: () => Eye;
}

/** What the drawing is told of a camp on this ground, whose lamp hangs so high over where the band is. */
export const campPlaceOf = (plan: CampPlace["plan"], lamp: GroundPoint & { readonly high: number }, viewer: CampPlace["viewer"], daylight = 1): CampPlace => ({
  plan,
  lamp: pointAt(lamp, plan.heightAt(lamp) + lamp.high),
  throat: pointAt(plan.throat, plan.heightAt(plan.throat)),
  daylight,
  viewer,
});

/**
 * One way of drawing the camp, such as ordinary 3D or pixel art: its ground, light, fires, air and rings. What stands
 * where, and who does what, is the stage's, the same whatever draws it.
 */
export interface CampDrawing extends CampDress {
  /** Whether everything needed to draw the camp, such as its shaders, is ready; asking has them made, for things as they are now. */
  isReady(): boolean;
  /** Called whenever what stands still in the camp has changed: the things that throw a shadow, and the sheets of paper on them, too thin for one. */
  stand(still: readonly AbstractMesh[], paper: readonly AbstractMesh[]): void;
  /** Has the ground beside the road be open here, such as over a grave, and nowhere else. */
  openGround(openings: readonly Opening[]): void;
  /** Draws a ring round what is picked, and no others: what is only pointed at lights up. */
  ring(picked: Ringed | null): void;
  /** Holds a light over somebody, or is on the way there from how the place is always lit, from 0 to 1; null has it lit as always. */
  spotlight(light: Spotlight | null, share?: number): void;
  /** Lets light fall on people, and on nobody else. */
  shafts(shafts: readonly Shaft[]): void;
  /** Has vapour come off somebody; null has none. */
  vapour(vapour: Vapour | null): void;
  /** Something this wide, in metres, struck the ground or a building here: earth and dust fly up. */
  strike(at: Vector3, wide: number): void;
  /** Something that stands still at other times has moved, as a building that goes up does: its shadow goes with it. */
  stir(): void;
  /** Moves its fires, its smoke and its light on by so many seconds. */
  update(seconds: number): void;
  /** Draws the camp as the viewer sees it. */
  draw(band: BandDrawn): void;
}

export type CampDrawingMaker = (scene: Scene, place: CampPlace) => CampDrawing;
