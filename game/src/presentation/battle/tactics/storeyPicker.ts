import type { PieceOf } from "../../ui/piece";
import { button, group, leavingKeys, mark } from "../../ui/pieces";
import type { Turned } from "../shownStorey";
import { ROOFS } from "../shownStorey";
import "./storeyPicker.css";

/** What each storey of a house is called, and its roof. */
const NAMES: ReadonlyMap<Turned, string> = new Map<Turned, string>([[ROOFS, "Roofs"], [1, "Upper floor"], [0, "Ground"], [-1, "Cellar"]]);

/** The storeys of a board's houses under their roofs, one over the other as they lie, to turn all houses to one: what lies over it comes off them. A board without houses has none of it. `turns` come from the top down. */
export const storeyPicker = (turns: readonly Turned[], shown: Turned, choose: (turned: Turned) => void): PieceOf<"part"> =>
  leavingKeys(
    group(
      { name: "storey-picker", label: "Which floor is shown", marks: { testid: "storeys" } },
      ...turns.map((turned) => button("other", { key: `storey ${turned}`, isOn: turned === shown, tip: "Takes off the houses what is over this. Ctrl and the wheel, or Page Up and Page Down, turn to the floor above and below", press: () => choose(turned) }, NAMES.get(turned) ?? `Floor ${turned}`)),
    ),
  );

/** Points to a storey over the one shown, or under it, where somebody is whom the board doesn't show now. */
export const storeyArrow = (isAbove: boolean): PieceOf<"part"> => mark({ name: `storey-arrow ${isAbove ? "above" : "below"}`, label: isAbove ? "On a floor above:" : "On a floor below:" });
