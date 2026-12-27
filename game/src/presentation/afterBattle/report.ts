import type { AftermathScreenModel, FallenModel, VeteranModel } from "../../application/view/viewModel";
import type { Child, Emit } from "../dom/elements";
import { buttonClass } from "../dom/button";
import { actionButton, el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { Tray } from "../dom/tray";

/** All there is to know of the battle, folded away behind a button: who got what, where each piece of loot went, what the battle was like, and the way to its statistics. */
export function battleReport(model: AftermathScreenModel, emit: Emit): HTMLElement {
  return new Tray("report", buttonClass("other")).render(
    "Battle report",
    [el("span", {}, "Details")],
    [
      el(
        "div",
        { className: "report-columns" },
        column(part("The band", ...[...model.fallen, ...model.standing].map((fighter) => row(fighter.name, whatBefell(fighter))))),
        column(
          model.loot.length > 0 && part("Loot", ...model.loot.map(({ name, detail, amount }) => row(name, `${detail} · ${amount}`))),
          model.underdog && part("Underdog bonus", el("p", { className: "small" }, ...withGold(model.underdog))),
          model.abilities.length > 0 && part("Abilities that took effect", ...model.abilities.map(({ name, when }) => row(name, when))),
          model.battlefield !== null && row("Battlefield", model.battlefield),
        ),
      ),
      el("div", { className: "report-foot" }, el("p", { className: "muted small" }, ...withGold(model.upkeepNote)), actionButton(model.statistics, emit, "other")),
    ],
  );
}

function whatBefell(fighter: VeteranModel | FallenModel): string {
  const fate = "verdict" in fighter ? [`${fighter.verdict} (${fighter.consequence})`] : [];
  const { growth } = fighter;
  return [...fate, ...(growth ? [`${growth.learnt} ${growth.of}`] : []), ...(growth?.levels ?? []).map((level) => `${level.label}: ${level.gain}`)].join(" · ") || "Learnt nothing";
}

function column(...parts: readonly Child[]): HTMLElement {
  return el("div", { className: "report-column" }, ...parts);
}

function part(heading: string, ...rows: readonly HTMLElement[]): HTMLElement {
  return el("section", { className: "report-part" }, el("h3", { className: "heading" }, heading), ...rows);
}

function row(name: string, text: string): HTMLElement {
  return el("div", { className: "report-row" }, el("span", { className: "name" }, name), el("span", { className: "muted small" }, ...withGold(text)));
}
