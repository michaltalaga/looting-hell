import type { MissionCostModel } from "../../application/view/viewModel";
import type { PieceOf } from "../ui/piece";
import { box, line } from "../ui/pieces";

/** What the mission costs with those chosen, against what it pays: the trade a player weighs in choosing who goes. */
export const billOf = (costs: MissionCostModel): PieceOf<"part"> =>
  box(
    { name: "quest-bill", marks: { testid: "mission-costs" } },
    ...costs.lines.map(({ label, amount }) => box({ name: "spread small bill-part" }, line({}, label), line({ name: "num" }, amount))),
    box({ name: "spread" }, line({}, costs.totalLabel), line({ name: "num", marks: { testid: "mission-cost" } }, costs.total)),
    box({ name: "spread bill-kept" }, line({}, costs.keptLabel), line({ name: `num kept-${costs.keptTone}`, marks: { testid: "mission-kept" } }, costs.kept)),
  );
