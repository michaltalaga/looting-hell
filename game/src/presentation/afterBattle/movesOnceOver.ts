import { canDo, movesDoing } from "../camp/people/bandMoves";
import type { CampLook, FighterLikeness } from "../camp/road/campLook";
import { POSES } from "../camp/road/poses";
import type { MovesAsked } from "../figures/moves/recordedMove";
import { MOVES } from "./troupe/acts";

const ANY_OF_THEM = [POSES.stand.clip, ...MOVES.onFeet, ...MOVES.fallen, ...MOVES.laden];

/** The moves that those who go into a battle may have to play once it is over, whatever comes of it. */
export function movesOnceOver(look: CampLook, going: readonly FighterLikeness[]): readonly MovesAsked[] {
  return going.flatMap((fighter) => {
    const figure = look.figureOf(fighter);
    return figure ? ANY_OF_THEM.filter((clip) => canDo(figure, clip)).map((clip) => movesDoing(clip, figure)) : [];
  });
}
