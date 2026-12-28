import type { StatModel } from "../../application/view/fighterFactsModel";
import type { Child } from "../dom/elements";
import { el } from "../dom/elements";
import { scrap } from "../dom/scrap";
import { statRow } from "../dom/statRow";
import type { CampSetting } from "./campScene";
import { pictureSlot } from "./picture";
import "./personStage.css";
import type { Likeness } from "./road/campLook";
import { turnable } from "./turnable";

/** Who stands at the top of a card about somebody, and what is told of them there. */
export interface OnStage {
  readonly name: string;
  readonly detail: readonly Child[];
  readonly numbers: readonly StatModel[];
  readonly likeness: Likeness;
  readonly wounded: boolean;
  /** What stands there where no picture of them can be had. */
  readonly standIn: () => Element;
}

/** The top of a card about somebody of the camp: they stand on a sheet of their own, to be turned round by hand, their name and numbers beside them. */
export function personStage({ name, detail, numbers, likeness, wounded, standIn }: OnStage, { look, pictures }: CampSetting): HTMLElement {
  return scrap(
    "div",
    { className: "person-stage" },
    turnable(pictureSlot("fighter-card-figure", (room) => pictures.fighter(look, likeness, wounded, room), standIn), () => pictures.turntable(look, likeness, wounded)),
    el("div", { className: "card-top" }, el("h3", { className: "heading" }, name), el("p", { className: "person-detail" }, ...detail)),
    numbers.length > 0 && el("div", { className: "fighter-numbers" }, statRow(numbers)),
  );
}
