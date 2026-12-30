import type { StatModel } from "../../application/view/fighterFactsModel";
import { statRow } from "../ui/parts/statRow";
import type { Child, PieceOf } from "../ui/piece";
import { box, heading, paragraph, scrap } from "../ui/pieces";
import type { CampSetting } from "./campScene";
import "./personStage.css";
import { pictureOfPerson } from "./pictured";
import type { Likeness } from "./road/campLook";

/** Who stands at the top of a card about somebody, and what is told of them there. */
export interface OnStage {
  readonly name: string;
  readonly detail: readonly Child[];
  /** How far they have come, all in one row; none: nothing is told of that. */
  readonly progress?: readonly StatModel[];
  readonly numbers: readonly StatModel[];
  readonly likeness: Likeness;
  readonly wounded: boolean;
  /** What stands there where no picture of them can be had. */
  readonly standIn?: Child;
}

/** The top of a card about somebody of the camp: they stand on a sheet of their own, to be turned round by hand, their name and numbers beside them. */
export const personStage = ({ name, detail, progress = [], numbers, likeness, wounded, standIn }: OnStage, setting: CampSetting): PieceOf<"part"> =>
  scrap(
    { name: "person-stage" },
    pictureOfPerson(setting, likeness, wounded, { name: "fighter-card-figure", standIn, turns: true }),
    box({ name: "card-top" }, heading({ name: "heading" }, name), paragraph({ name: "person-detail" }, ...detail)),
    numbers.length + progress.length > 0 && box({ name: "fighter-numbers" }, progress.length > 0 && statRow(progress), numbers.length > 0 && box({ name: "in-a-column" }, statRow(numbers))),
  );
