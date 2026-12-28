import type { DrawnPart } from "../engine/drawnPart";
import type { Matrix } from "../space/matrix";
import type { BodyRows } from "./bodyRows";

/** Rows of a body's moves for each second of a clip, where it isn't asked for finer. */
export const BAKE_FPS = 30;
/** The parts of a body whose colour never changes from fighter to fighter. */
export const UNTINTED: ReadonlySet<string> = new Set(["eyes"]);

/** Which rows of a body's moves a clip has: its first and last, and how many it plays a second. */
export interface ClipRows {
  readonly start: number;
  readonly end: number;
  readonly rate: number;
}

/** The corners of one part of a body as it is modelled, three numbers each, the bones that move each, by their numbers, and how much; four to a corner. */
export interface Skin {
  readonly corners: ArrayLike<number>;
  readonly bones: ArrayLike<number>;
  readonly weights: ArrayLike<number>;
  /** Which of the body's recordings has the bones as they move this part. */
  readonly recording: number;
}

/** A part of a body, such as its skin or a coat. */
export interface BodyPart extends DrawnPart {
  /** Where it sits in the model. */
  readonly world: Matrix;
  /** Its simple copy, with far fewer triangles, for whoever is too far off to show the difference; null where the model has none. */
  readonly far: BodyPart | null;
  /** Its corners and what moves them, read off the model as they are asked for; null for a part that no bone moves. */
  skin(): Skin | null;
}

/** A body with all of its moves ready, each a run of rows: it can be drawn, and measured, in any of them. */
export interface Body {
  /** The address of its model. */
  readonly url: string;
  /** Its parts as drawn near the viewer, each with its simple copy. */
  readonly parts: readonly BodyPart[];
  readonly clips: ReadonlyMap<string, ClipRows>;
  /** Each socket bone's place in the model, row by row. */
  readonly sockets: ReadonlyMap<string, Float32Array>;
  /** Where each joint is in the model, row by row: three numbers a row. */
  readonly joints: readonly Float32Array[];
  /** The bone of each of those joints. */
  readonly jointNames: readonly string[];
  /** How high its highest part reaches as modelled, standing, in metres. */
  readonly height: number;
  /** Everything recorded of a row at once, to be read, and written into the spare ones. */
  readonly rows: BodyRows;
  /** What the model says beside its bones, by the bone's name. */
  readonly notes: ReadonlyMap<string, unknown>;
}
