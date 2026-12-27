import type { AftermathScreenModel, FallenModel, VeteranModel } from "../../application/view/viewModel";
import type { Child, Emit } from "../dom/elements";
import { actionButton, el, focusKey } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { largeSheet } from "../dom/largeSheet";
import "./detailsSheet.css";

/** All there is to know of the battle, on a sheet laid over the screen: who got what, where each piece of loot went, what the battle was like, and the way to its statistics. */
export function detailsSheet(model: AftermathScreenModel, emit: Emit): HTMLElement {
  const { close } = model.details;
  return largeSheet(
    { label: "Battle report", testId: "battle-details", close: { label: close.label, focus: focusKey(close.intent), onClose: () => emit(close.intent) } },
    el(
      "div",
      { className: "battle-details" },
      el("header", {}, el("h2", { className: "heading big" }, model.mission?.name ?? model.title), el("p", { className: "muted" }, model.summary)),
      el(
        "div",
        { className: "details-columns" },
        column(part("The band", ...[...model.fallen, ...model.standing].map((fighter) => row(fighter.name, whatBefell(fighter))))),
        column(
          model.loot.length > 0 && part("Loot", ...model.loot.map(({ name, detail, amount }) => row(name, `${detail} · ${amount}`))),
          model.underdog && part("Underdog bonus", el("p", {}, ...withGold(model.underdog))),
          model.abilities.length > 0 && part("Abilities that took effect", ...model.abilities.map(({ name, when }) => row(name, when))),
          model.battlefield !== null && row("Battlefield", model.battlefield),
        ),
      ),
      el("div", { className: "details-foot" }, el("p", { className: "muted" }, ...withGold(model.upkeepNote)), actionButton(model.statistics, emit, "other")),
    ),
  );
}

function whatBefell(fighter: VeteranModel | FallenModel): string {
  const fate = "verdict" in fighter ? [`${fighter.verdict} (${fighter.consequence})`] : [];
  const { growth } = fighter;
  return [...fate, ...(growth ? [`${growth.learnt} ${growth.of}`] : []), ...(growth?.levels ?? []).map((level) => `${level.label}: ${level.gain}`)].join(" · ") || "Learnt nothing";
}

function column(...parts: readonly Child[]): HTMLElement {
  return el("div", { className: "details-column" }, ...parts);
}

function part(heading: string, ...rows: readonly HTMLElement[]): HTMLElement {
  return el("section", { className: "details-part" }, el("h3", { className: "heading" }, heading), ...rows);
}

function row(name: string, text: string): HTMLElement {
  return el("div", { className: "details-row" }, el("span", { className: "name" }, name), el("span", { className: "muted" }, ...withGold(text)));
}
