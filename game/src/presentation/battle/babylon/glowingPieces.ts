import { Vector3 } from "@babylonjs/core";
import type { Board, SceneryPiece } from "../../../domain/battle/board";
import type { PropDefinition } from "../../../domain/model/battlefield";
import { pieceMatrix } from "./piecePlace";

/** Where a prop's light hangs when nothing burns on it, as a share of its height: a lantern's glass, a pool's surface. */
const LIGHT_HEIGHT = 0.9;

/** A fire on the board: where its flames rise from, and how wide it is, in metres. */
export interface BoardFire {
  readonly at: Vector3;
  readonly width: number;
}

/** A piece of scenery that casts light: its colour, where the light comes from, and the fires that burn on it. */
export interface GlowingPiece {
  readonly prop: PropDefinition;
  readonly colour: string;
  readonly light: Vector3;
  readonly fires: readonly BoardFire[];
}

/** The board's glowing pieces, each with its fires where the board has them. */
export function glowingPieces(board: Board, props: readonly PropDefinition[]): GlowingPiece[] {
  return board.pieces.flatMap((piece) => {
    const prop = props.find((candidate) => candidate.id === piece.propId);
    return prop?.glow ? [glowing(piece, prop, prop.glow)] : [];
  });
}

function glowing(piece: SceneryPiece, prop: PropDefinition, colour: string): GlowingPiece {
  const place = pieceMatrix(piece, prop);
  // Seen from its front, a model's right is toward -x: Babylon's axes are left-handed.
  const fires = (prop.fires ?? []).map(({ right, front, height, width }) => ({ at: Vector3.TransformCoordinates(new Vector3(-right, height, front), place), width }));
  const light = fires.length > 0 ? middleOf(fires) : new Vector3(piece.at.x, prop.size.height * LIGHT_HEIGHT, piece.at.z);
  return { prop, colour, light, fires };
}

function middleOf(fires: readonly BoardFire[]): Vector3 {
  return fires.reduce((sum, { at }) => sum.addInPlace(at), Vector3.Zero()).scaleInPlace(1 / fires.length);
}
