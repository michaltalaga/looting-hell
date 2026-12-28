import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { TacticalViewModel } from "../../../application/view/battle/tacticalViewModel";
import { adminTools } from "../../ui/parts/adminTools";
import type { Child, PieceOf } from "../../ui/piece";
import type { Place } from "../../ui/place";
import { actionButton, box, head, line, paragraph } from "../../ui/pieces";

/** What else stands in the bar: the look's picker where there is one, the game's options, and an admin's tools, which hang under it. */
export interface InBar {
  readonly look: Child;
  readonly options: readonly Child[];
  readonly forAdmin: readonly Child[];
  /** Has whoever holds this know where the bar is. */
  readonly place: Place;
}

/** The line over a battle: what it is called and won by, how far it is, and the way off the field. */
export const battleBar = ({ title, goal, heading, carried, turn, yourTurn, retreat }: TacticalViewModel, emit: (intent: TacticalIntent) => void, { look, options, forAdmin, place }: InBar): PieceOf<"part"> => ({
  ...head(
    { name: "battle-bar" },
    box({ name: "battle-title" }, title, goal && paragraph({ name: "battle-goal", marks: { testid: "goal" } }, goal)),
    line({ name: "tactics-heading", marks: { testid: "round" } }, heading),
    carried && line({ name: "battle-carried", marks: { testid: "carried" } }, carried),
    turn && line({ name: `tactics-turn${yourTurn ? " yours" : ""}`, marks: { testid: "turn" } }, turn),
    box({ name: "battle-look-slot" }, look),
    line({ name: "grow" }),
    box({ name: "battle-options-slot" }, ...options),
    retreat && actionButton(retreat, emit, "destroy"),
    adminTools("battle-options-slot battle-admin trays-left", ...forAdmin),
  ),
  place,
});
