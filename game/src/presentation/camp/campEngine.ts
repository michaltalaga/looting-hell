import type { GlowingPiece } from "../battle/stage/scenery/glowingPieces";
import type { EngineCanvas } from "../engine/engineCanvas";
import type { FigureEngine } from "../engine/figureEngine";
import type { ThingEngine } from "../engine/thingEngine";
import type { Eye } from "../space/eye";
import type { Vector3 } from "../space/vector3";
import type { Canvas } from "../ui/piece";
import type { CampPose } from "./people/campPose";
import type { GroundPoint } from "./road/ground";
import type { RoadPlan } from "./road/roadPlan";
import { pointAt } from "./road/thing";

/** A piece of the ground that is cut out, such as over a grave: its corners in order round it, bulging nowhere inward. */
export type Opening = readonly GroundPoint[];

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

/** The colour of the ring round what is picked, and round a villager who is, as they aren't the player's. */
export const RING_COLOURS = { picked: "#ffc65a", villager: "#93d3a6" } as const;

/** What a ring goes round: where it stands, and how wide the ring is, in metres. */
export interface Ringed {
  readonly at: Vector3;
  readonly ring: number;
  /** Its colour once picked, where that isn't the one of whatever is the player's. */
  readonly colour?: string;
}

/** What the engine is told of the place. */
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

/** What the engine is told of a camp on this ground, whose lamp hangs so high over where the band is. */
export const campPlaceOf = (plan: CampPlace["plan"], lamp: GroundPoint & { readonly high: number }, viewer: CampPlace["viewer"], daylight = 1): CampPlace => ({
  plan,
  lamp: pointAt(lamp, plan.heightAt(lamp) + lamp.high),
  throat: pointAt(plan.throat, plan.heightAt(plan.throat)),
  daylight,
  viewer,
});

/** What is seen of a camp besides who and what is there: its ground, its light, its air and its rings. */
export interface CampShow {
  /** Whether everything needed to draw the camp, such as its shaders, is ready; asking has them made, for things as they are now. */
  isReady(): boolean;
  /** Has the ground beside the road be open here, such as over a grave, and nowhere else. */
  openGround(openings: readonly Opening[]): void;
  /** Lights the things that stand there and shine by themselves, such as lamps, and puts out all others; the lamp where the band gathers, and the gate, always shine. */
  shine(glowing: readonly GlowingPiece[]): void;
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
}

/** What draws one camp, whichever 3D engine that is and in whatever look. What stands where, and who does what, is told it. */
export interface CampEngine extends CampShow {
  /** The people, and what they hold. */
  readonly figures: FigureEngine;
  /** What is in nobody's hands, thrown or lying about, drawn as what is held is. */
  readonly loose: FigureEngine;
  /** Whatever stands still. */
  readonly things: ThingEngine;
  /** Draws the camp as the viewer sees it, with everybody held so. */
  draw(poses: readonly CampPose[]): void;
}

/** An engine that draws camps on one canvas. */
export interface CampCanvas extends EngineCanvas {
  /** Sets up a camp to be drawn there. */
  camp(place: CampPlace): CampEngine;
  /** How many times as wide as high its picture is. */
  readonly aspect: number;
}

/** Makes the engine that draws camps on a canvas. */
export type CampCanvasMaker = (canvas: Canvas) => CampCanvas;
