import type { AftermathScreenModel, RosterRowModel } from "../../../../application/view/viewModel";
import type { MovesAsked } from "../../../figures/moves/recordedMove";
import { movesOfThrowing } from "../../loot/handing";
import { canDo, movesDoing } from "../../people/bandMoves";
import type { CampLook } from "../../road/campLook";
import { POSES } from "../../road/poses";
import { movesOf } from "../carrying/moves";
import { LADEN, STROLL } from "../rooms";
import { LookingOn, MOURNING, WATCHING } from "./lookingOn";

/** What somebody may do on the way home besides walking: bring what they carried out, and carry whoever fell. */
const BRINGING_LOOT: readonly string[] = [LADEN.stands.clip, LADEN.walk, ...movesOfThrowing({ inArms: 0, inPack: [0] })];
const CARRYING_SOMEBODY: readonly string[] = [...movesOf("front").all, ...movesOf("rear").all];

/** What came of a battle, as far as it says who comes home how. */
interface Outcome extends Pick<AftermathScreenModel, "brought"> {
  readonly cards: readonly Pick<RosterRowModel, "fighterId" | "recruitId" | "lastingInjuries" | "dead" | "recovering">[];
}

/**
 * The moves that those who fought may play on their way home, those first that all of them wait for: nobody comes out of
 * the gate of Hell before they are at hand, so they are worked out while the player still looks at what came of the battle.
 */
export function movesHome({ figureOf }: Pick<CampLook, "figureOf">, { cards, brought }: Outcome): readonly MovesAsked[] {
  const walkers = cards.filter(({ dead, recovering }) => !dead && !recovering);
  const doings = cards.some(({ dead }) => dead) ? MOURNING : WATCHING;
  const inTurn = [
    (id: string) => [STROLL.stands.clip, STROLL.walk, POSES[LookingOn.doingOf(id, { doings })].clip],
    () => (brought === null ? [] : BRINGING_LOOT),
    () => (walkers.length === cards.length ? [] : CARRYING_SOMEBODY),
  ];
  return inTurn.flatMap((clipsOf) => walkers.flatMap((walker) => {
    const figure = figureOf(walker);
    return figure ? clipsOf(walker.fighterId).filter((clip) => canDo(figure, clip)).map((clip) => movesDoing(clip, figure)) : [];
  }));
}
