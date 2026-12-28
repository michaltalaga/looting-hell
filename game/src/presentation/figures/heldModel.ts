import type { PartFit } from "../../domain/model/look";
import type { HeldPart } from "../battle/fighterFigure";
import type { Room } from "../battle/room/room";
import { roomOf } from "../battle/room/room";
import type { DrawnPart, ModelPiece } from "../engine/drawnPart";
import { Matrix, spotIn } from "../space/matrix";
import { Quaternion } from "../space/quaternion";
import { Vector3 } from "../space/vector3";
import { Bowstring } from "./bow/bowstring";

/** The fit of a part held as its model is. */
const AS_MADE: PartFit = { turn: { x: 0, y: 0, z: 0 }, offset: { x: 0, y: 0, z: 0 } };

/** A piece of something held. */
export interface HeldPiece extends DrawnPart, ModelPiece {
  /** Its faces, three of its corners each, by their numbers. */
  faces(): ArrayLike<number>;
}

/** A part's model, held at a bone. */
export interface HeldModel<Piece extends HeldPiece = HeldPiece> {
  readonly pieces: readonly Piece[];
  /** Every corner of its pieces. */
  readonly corners: readonly Vector3[];
  /** How long it is, in metres: parts are made upright. */
  readonly length: number;
  /** The string it shoots with; null for what has none. */
  readonly string: Bowstring | null;
}

/** Something held that is made of these pieces. */
export function heldModel<Piece extends HeldPiece>(pieces: readonly Piece[]): HeldModel<Piece> {
  const corners = pieces.flatMap((piece) => piece.corners);
  const top = corners.reduce((highest, { y }) => Math.max(highest, y), -Infinity);
  const bottom = corners.reduce((lowest, { y }) => Math.min(lowest, y), Infinity);
  return { pieces, corners, length: top - bottom, string: Bowstring.of(pieces) };
}

/** A held part's size and fit as a matrix: grown, turned about the socket's axes, then moved along them. */
export function fitMatrix({ fit, grown }: HeldPart, length: number): Matrix {
  const { turn, offset } = fit ?? AS_MADE;
  const across = grown?.times ?? 1;
  // A part already longer than it may grow to keeps its length.
  const along = grown && across > 1 ? Math.min(across, Math.max(1, grown.longest / length)) : across;
  return Matrix.Compose(new Vector3(across, along, across), Quaternion.RotationYawPitchRoll(toRadians(turn.y), toRadians(turn.x), toRadians(turn.z)), new Vector3(offset.x, offset.y, offset.z));
}

/** The room a thing takes that stands or lies there. */
export const roomOfHeld = ({ corners }: Pick<HeldModel, "corners">, place: Matrix): Room => roomOf(corners.flatMap((corner) => spotIn(corner, place).asArray()));

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
