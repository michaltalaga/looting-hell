import { facingTo } from "../../../domain/battle/battleState";
import type { Board, SceneryPiece } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { spotOf } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { OpeningPlan, Watch } from "../../../domain/battle/ports/openingPlan";
import { cellsAt } from "../freeWalk/sharedSpots";

/** How far before what they keep they stand, and how far from one another, in metres: something as large as they are passes between them. */
const BEFORE_IT = 1.4;
const APART = 2.6;
/** How far ahead of it they look. */
const LOOK_AHEAD = 10;

/**
 * Another plan, but for the first who keep watch in it: they stand before a prop, such as a gate, to either side of its
 * middle and with their backs to it, and never leave it. Where there is none of that prop, all is as in the other plan.
 */
export function keepingWatchBefore(propId: string, plan: OpeningPlan): OpeningPlan {
  return {
    ...plan,
    watches(board, space, entrance, guards, random) {
      const watches = plan.watches(board, space, entrance, guards, random);
      const [first, ...others] = watches;
      const kept = board.pieces.find((piece) => piece.propId === propId);
      return first && kept ? [before(kept, first.posts.length, board, space), ...others] : watches;
    },
  };
}

function before(kept: SceneryPiece, guards: number, board: Board, space: GridSpace): Watch {
  const front = (footprintOf(kept, board)?.depth ?? 0) / 2 + BEFORE_IT;
  const ahead = spotOf(kept, 0, front + LOOK_AHEAD);
  const taken: Point[] = [];
  const posts = Array.from({ length: guards }, (_, index) => {
    const wanted = spotOf(kept, (index - (guards - 1) / 2) * APART, front);
    const [at = wanted] = cellsAt(space, wanted, 1, (cell) => taken.some((other) => space.crowds(other, cell)));
    taken.push(at);
    return { at, facing: facingTo(at, ahead) };
  });
  return { posts, round: posts.slice(0, 1).map(({ at }) => at) };
}

const footprintOf = ({ at, turn }: SceneryPiece, { obstacles }: Board): Footprint | undefined => obstacles.map(({ footprint }) => footprint).find((footprint) => footprint.at.x === at.x && footprint.at.z === at.z && footprint.turn === turn);
