import type { AilShown, AskShown } from "../../../application/view/battle/battlePicture";
import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { PieceOf } from "../../ui/piece";
import { button, group, keyOf, leavingKeys, line } from "../../ui/pieces";
import "./overTheHead.css";

/** What is wrong with a fighter, under their name; nothing where nothing is. */
export const ailments = (ails: readonly AilShown[]): PieceOf<"part"> | null => ails.length === 0 ? null : group({ name: "tag-ails" }, ...ails.map(({ kind, name, tells }) => line({ name: `tag-ail ${kind}`, marks: { testid: "ail" }, tip: tells }, name)));

/** What the player can tell a fighter to do besides walking and striking plain blows, as small buttons over their name, the one their next blow is to be pressed. What makes a weapon ready is in the colour of what mends, so that it is seen at once. */
export const askingsOver = (asks: readonly AskShown[], emit: (intent: TacticalIntent) => void): PieceOf<"part"> | null =>
  asks.length === 0
    ? null
    : leavingKeys(
      group(
        { name: "tag-asks", label: "What else they can do", marks: { testid: "asks" } },
        ...asks.map(({ label, cost, tells, intent, enabled, reason, isAsked }) => button(intent.type === "load" ? "make" : "other", { key: keyOf(intent), isOn: isAsked, enabled, tip: enabled || reason === null ? tells : `${reason} ${tells}`, press: () => emit(intent) }, label, cost !== null && line({ name: "ask-cost" }, ` ${cost}`))),
      ),
    );
