import type { BoardPicture, PieceShown } from "../../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../../domain/model/scenery";
import { spotIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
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
  readonly prop: PropLook;
  readonly colour: string;
  readonly light: Vector3;
  readonly fires: readonly BoardFire[];
}

/** The board's glowing pieces, each with its fires where the board has them. */
export function glowingPieces(board: BoardPicture, props: readonly PropLook[]): GlowingPiece[] {
  return board.pieces.flatMap((piece) => {
    const prop = props.find((candidate) => candidate.id === piece.propId);
    return prop?.glow ? [glowing(piece, prop, prop.glow)] : [];
  });
}

function glowing(piece: PieceShown, prop: PropLook, colour: string): GlowingPiece {
  const place = pieceMatrix(piece);
  // Seen from its front, a model's right is toward -x: Babylon's axes are left-handed.
  const fires = (prop.fires ?? []).map(({ right, front, height, width }) => ({ at: spotIn(new Vector3(-right, height, front), place), width }));
  const light = fires.length > 0 ? Vector3.Middle(fires.map(({ at }) => at)) : new Vector3(piece.at.x, prop.size.height * LIGHT_HEIGHT, piece.at.z);
  return { prop, colour, light, fires };
}
