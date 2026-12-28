import type { GrowthModel } from "../../application/view/viewModel";
import type { PieceOf } from "../ui/piece";
import { line, strong } from "../ui/pieces";

/** How much is told of what somebody learnt: nothing yet, how much it was, or the levels it raised them too. */
export type GrowthTold = "not yet" | "learnt" | "risen";

const TOLD_AS: Readonly<Record<GrowthTold, string>> = { "not yet": "", learnt: "learnt", risen: "learnt risen" };

/** What somebody learnt, how far on the way to the next level that took them, and the levels it raised them. */
export function growthPlate({ learnt, of, levels, fills }: GrowthModel, told: GrowthTold): PieceOf<"part"> {
  const level = told === "risen" ? fills.length - 1 : 0;
  const { from, to } = fills[level] ?? { from: 0, to: 0 };
  return line(
    { name: `growth ${TOLD_AS[told]}` },
    line({ name: "growth-levels" }, ...(told === "risen" ? levels.flatMap(({ label, gain }) => [strong({}, label), line({ name: "growth-gain" }, gain)]) : [])),
    line({ name: "growth-learnt" }, learnt, line({ name: "growth-of" }, ` ${of}`)),
    // Another level's way begins to fill anew.
    line({ name: "growth-bar", unread: true }, line({ name: "growth-fill", key: `level ${level}`, amounts: { from, to } })),
  );
}
