import type { Sight } from "../space/eye";
import type { Matrix } from "../space/matrix";
import type { Vector3 } from "../space/vector3";
import type { Canvas } from "../ui/piece";

/** A part of a model as its file has it. */
export interface ModelPart {
  /** Where its own axes are in the model. */
  readonly local: Matrix;
  /** Its corners, three numbers each along its own axes, and its faces, three corners each, by their numbers. */
  readonly corners: ArrayLike<number>;
  readonly faces: ArrayLike<number>;
  /** What the file says beside it; undefined where it says nothing. */
  readonly notes: unknown;
}

/** What a corner has that moves with it: where it is, which way it faces, how its picture lies there, whose fourth number stays, and how far it may go in the wind. */
export type CornerKind = "places" | "facings" | "lies" | "wind";

/** Numbers of every corner of a part, so many each, as they were made and as they are to be now. */
export interface CornerNumbers {
  readonly kind: CornerKind;
  readonly wide: number;
  readonly made: Float32Array;
  readonly now: Float32Array;
}

/** A part of something that stands there whose corners can be moved, whatever other copies of its model do. */
export interface LoosePart {
  readonly numbers: readonly CornerNumbers[];
  /** Has them be seen as they are `now`. */
  show(): void;
  /** Its corners are where they were made again, and stay there. */
  settle(): void;
}

/** Something that stands there, or many of one model. */
export interface Standing {
  /** Whether it is to be seen: it may stand ready long before it is. */
  show(isSeen: boolean): void;
  /** Lets the corners of one of its model's parts be moved, by that part's number. */
  loosen(part: number): LoosePart;
  remove(): void;
}

/** A model that has been read, to be stood there as often as is asked. */
export interface ThingModel {
  /** Those with anything to them. */
  readonly parts: readonly ModelPart[];
  stand(name: string, at: Matrix): Standing;
  /** Stands one in each of these places, all of them drawn in one go. */
  standAll(name: string, places: readonly Matrix[]): Standing;
}

/** A sheet of paper: its corners in the world, three numbers each, where in its picture each is, two numbers from the bottom left, and three corners to a face. */
export interface Sheet {
  readonly corners: readonly number[];
  readonly pictured: readonly number[];
  readonly faces: readonly number[];
}

/** A sheet that hangs there. */
export type Hanging = Pick<Standing, "show" | "remove">;

/** What draws whatever stands still, whichever 3D engine that is. */
export interface ThingEngine {
  modelOf(url: string): Promise<ThingModel>;
  /** Hangs up a sheet with a picture on it, cut out along the picture's edge. */
  hang(name: string, sheet: Sheet, picture: Canvas): Hanging;
  /** Where whoever looks this way sees the first of what stands there alone and is shown; null where nothing is. */
  firstMet(way: Sight): Vector3 | null;
}
