import type { AftermathScreenModel, RosterRowModel } from "../../../../application/view/viewModel";
import type { MovesAsked } from "../../../figures/moves/recordedMove";
import { movesOfThrowing } from "../../loot/handing";
import { canDo, movesDoing } from "../../people/bandMoves";
import { villagersOf } from "../../road/arrangeVillagers";
import type { CampFigure, CampLook } from "../../road/campLook";
import { POSES } from "../../road/poses";
import { movesOf } from "../carrying/moves";
import { LADEN, STROLL } from "../rooms";
import { DECLARING_MOVES } from "./gate/declaring";
import { LookingOn, MOURNING, WATCHING } from "./lookingOn";
import { DROLLERIES } from "./whatGoesWrong";

/** What somebody may do on the way home besides walking: bring what they carried out, and carry whoever fell. */
const BRINGING_LOOT: readonly string[] = [LADEN.stands.clip, LADEN.walk, ...movesOfThrowing({ inArms: 0, inPack: [0] })];
const CARRYING_SOMEBODY: readonly string[] = [...movesOf("front").all, ...movesOf("rear").all];
const DECLARING: readonly string[] = [...DECLARING_MOVES.free, ...DECLARING_MOVES.answers, ...DECLARING_MOVES.laden];

/** What came of a battle, as far as it says who comes home how. */
interface Outcome extends Pick<AftermathScreenModel, "brought" | "drolleries"> {
  readonly cards: readonly Pick<RosterRowModel, "fighterId" | "recruitId" | "lastingInjuries" | "dead" | "recovering">[];
}

type Look = Pick<CampLook, "figureOf" | "villager"> & Parameters<typeof villagersOf>[0];

/**
 * The moves that those who fought may play on their way home, those first that all of them wait for: nobody comes out of
 * the gate of Hell before they are at hand, so they are worked out while the player still looks at what came of the battle.
 */
export function movesHome(look: Look, { cards, brought, drolleries }: Outcome): readonly MovesAsked[] {
  const walkers = cards.filter(({ dead, recovering }) => !dead && !recovering);
  const doings = cards.some(({ dead }) => dead) ? MOURNING : WATCHING;
  const officers = brought === null || !drolleries.includes(DROLLERIES.stopped) ? [] : villagersOf(look, [], drolleries).filter((id) => look.villager(id)?.components?.inspects);
  const inTurn = [
    (id: string) => [STROLL.stands.clip, STROLL.walk, POSES[LookingOn.doingOf(id, { doings })].clip],
    () => (brought === null ? [] : BRINGING_LOOT),
    () => (walkers.length === cards.length ? [] : CARRYING_SOMEBODY),
    () => (officers.length === 0 ? [] : DECLARING),
  ];
  const movesFor = (figure: CampFigure | null, clips: readonly string[]) => (figure ? clips.filter((clip) => canDo(figure, clip)).map((clip) => movesDoing(clip, figure)) : []);
  return [
    ...inTurn.flatMap((clipsOf) => walkers.flatMap((walker) => movesFor(look.figureOf(walker), clipsOf(walker.fighterId)))),
    ...officers.flatMap((villagerId) => movesFor(look.figureOf({ villagerId }), DECLARING_MOVES.stamps)),
  ];
}
