import type { MissionCardModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { actionButton, badge, el } from "./elements";

/** A mission's entry: name, reward and guards first; its tale folded away. */
export function missionEntry(mission: MissionCardModel, emit: Emit): HTMLElement {
  return el(
    "section",
    { className: `mission${mission.chosen ? " chosen" : ""}`, attrs: { "data-mission": mission.missionId, "aria-label": mission.name } },
    el("div", { className: "spread baseline" }, el("h4", { className: "fell" }, mission.name), badge(mission.intel)),
    el("p", { className: "mission-reward small" }, el("span", { className: "muted" }, "Pays "), mission.reward.join(" · ")),
    el("p", { className: "mission-guards small" }, el("span", { className: "muted" }, "Guarded by "), mission.guards),
    mission.guardGroups && el("ul", { className: "guard-groups small" }, ...mission.guardGroups.map((group) => el("li", {}, `${group.count} × ${group.name}`))),
    el("details", { className: "mission-tale small muted" }, el("summary", {}, "The tale"), el("p", {}, mission.description)),
    actionButton(mission.action, emit, "button button-small"),
  );
}
