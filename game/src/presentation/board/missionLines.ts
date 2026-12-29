import type { MissionCardModel } from "../../application/view/missionCardModel";
import type { Child, PieceOf } from "../ui/piece";
import { line, paragraph } from "../ui/pieces";

/** What a mission pays, or what there is to be had on it. */
export const prize = ({ reward }: MissionCardModel): PieceOf<"part"> => paragraph({ name: "quest-prize" }, ...reward.map((each) => line({}, each)));

export const tale = (words: string): PieceOf<"part"> => paragraph({ name: "quest-tale" }, words);

/** Who has a mission done, and what they pay for; nothing where nobody asked for it. */
export const client = ({ client: terms }: MissionCardModel): Child => terms && paragraph({ name: "quest-client" }, terms);

/** That a mission, or the relic it is for, opens the way further down into hell; nothing of one that doesn't. */
export const opens = ({ opens: words }: Pick<MissionCardModel, "opens">): Child => words && paragraph({ name: "quest-opens" }, words);

/** Who guards a mission, as much as is known. */
export function guards({ guards: who, guardGroups, intel }: MissionCardModel): PieceOf<"part"> {
  return paragraph(
    { name: "quest-guards" },
    `Guarded by ${who}`,
    guardGroups && line({ name: "quest-guard-groups" }, guardGroups.map((group) => `${group.count} × ${group.name}`).join(", ")),
    line({ name: "quest-intel" }, intel.text),
  );
}
