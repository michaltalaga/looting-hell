import type { MissionCardModel } from "../../../application/view/missionCardModel";
import { el } from "../elements";
import { withGold } from "../goldText";

/** What a mission pays, or what there is to be had on it. */
export const prize = ({ reward }: MissionCardModel): HTMLElement => el("p", { className: "quest-prize" }, ...reward.map((each) => el("span", {}, ...withGold(each))));

export const tale = (words: string): HTMLElement => el("p", { className: "quest-tale" }, words);

/** Who has a mission done, and what they pay for; nothing where nobody asked for it. */
export const client = ({ client: terms }: MissionCardModel): HTMLElement | null => (terms === null ? null : el("p", { className: "quest-client" }, terms));

/** That a mission, or the relic it is for, opens the way further down into hell; nothing of one that doesn't. */
export const opens = ({ opens: words }: Pick<MissionCardModel, "opens">): HTMLElement | null => (words === null ? null : el("p", { className: "quest-opens" }, words));

/** Who guards a mission, as much as is known. */
export function guards(mission: MissionCardModel): HTMLElement {
  return el(
    "p",
    { className: "quest-guards" },
    `Guarded by ${mission.guards}`,
    mission.guardGroups && el("span", { className: "quest-guard-groups" }, mission.guardGroups.map((group) => `${group.count} × ${group.name}`).join(", ")),
    el("span", { className: "quest-intel" }, mission.intel.text),
  );
}
