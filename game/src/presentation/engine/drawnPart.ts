import type { Colour } from "../space/colour";
import type { Matrix } from "../space/matrix";
import type { Vector3 } from "../space/vector3";

/** A piece of a model as made: its name, its place in the model, and its corners there. */
export interface ModelPiece {
  readonly name: string;
  readonly local: Matrix;
  readonly corners: readonly Vector3[];
}

/** A piece of a model that is put into every picture anew, as many times over as is asked. */
export interface DrawnPart {
  readonly name: string;
  /** Puts one more of it into this picture: where its own axes are taken, what colour its own is multiplied by, and which row of its moves it is held in; as made where nothing is said of those. */
  draw(at: Matrix, colour?: Colour, row?: number): void;
}
