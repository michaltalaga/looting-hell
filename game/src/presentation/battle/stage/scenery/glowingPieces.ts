import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../../domain/model/scenery";
import type { Matrix } from "../../../space/matrix";
import { spotIn } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";
import { pieceMatrix } from "./piecePlace";

/** Where a prop's light hangs when nothing burns on it, as a share of its height: a lantern's glass, a pool's surface. */
const LIGHT_HEIGHT = 0.9;

/** A fire narrower than this, in metres, such as a lantern's, is a mere light: no flames, sparks or smoke are seen of it. */
const LEAST_FIRE = 0.4;
/** How far a light reaches, in metres: a fire's, a lantern's, and what else shines past its own edge. */
const REACH = { fire: 6.5, lantern: 4.5, pastEdge: 3 } as const;
/** How far round it the air glows, in metres: round a fire, and round any other light. */
const HALO = { fire: 2.7, lantern: 1.5 } as const;

/** A fire on the board: where its flames rise from, and how wide it is, in metres. */
export interface BoardFire {
  readonly at: Vector3;
  readonly width: number;
}

/** A piece of scenery that casts light: its colour, where the light comes from, how far that reaches and how far round it the air glows, in metres, and the fires that burn on it. */
export interface GlowingPiece {
  readonly prop: PropLook;
  readonly colour: string;
  readonly light: Vector3;
  readonly reach: number;
  readonly halo: number;
  readonly fires: readonly BoardFire[];
}

/** Whether flames are seen on a fire, with sparks and smoke over them. */
export const isAblaze = ({ width }: BoardFire): boolean => width >= LEAST_FIRE;

/** The board's glowing pieces, each with its fires where the board has them. */
export function glowingPieces(board: BoardPicture, props: readonly PropLook[]): GlowingPiece[] {
  return board.pieces.flatMap((piece) => {
    const prop = props.find((candidate) => candidate.id === piece.propId);
    return prop ? glowOf(prop, pieceMatrix(piece)) : [];
  });
}

/** How a prop shines that stands in this place, wherever that is; nothing for one that casts no light. */
export function glowOf(prop: PropLook, place: Matrix): GlowingPiece[] {
  const { glow: colour } = prop;
  if (!colour) return [];
  // Seen from its front, a model's right is toward -x: Babylon's axes are left-handed.
  const fires = (prop.fires ?? []).map(({ right, front, height, width }) => ({ at: spotIn(new Vector3(-right, height, front), place), width }));
  const light = fires.length > 0 ? Vector3.Middle(fires.map(({ at }) => at)) : spotIn(new Vector3(0, prop.size.height * LIGHT_HEIGHT, 0), place);
  const burns = fires.some(isAblaze);
  return [{ prop, colour, light, fires, reach: burns ? REACH.fire : reachOf(prop, fires), halo: burns ? HALO.fire : HALO.lantern }];
}

const reachOf = ({ size: { width, depth } }: PropLook, fires: readonly BoardFire[]): number => (fires.length > 0 ? REACH.lantern : Math.max(REACH.lantern, Math.max(width, depth) / 2 + REACH.pastEdge));
