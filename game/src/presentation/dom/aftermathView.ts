import type { AftermathScreenModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { ARROW_ICON, actionButton, el, icon } from "./elements";

export function aftermathView(model: AftermathScreenModel, emit: Emit): HTMLElement {
  return el(
    "div",
    { className: "screen aftermath", attrs: { "data-testid": "aftermath-screen" } },
    reportPanel(model),
    fatesPanel(model),
    lootPanel(model, emit),
  );
}

function reportPanel(model: AftermathScreenModel): HTMLElement {
  return el(
    "aside",
    { className: "panel side", attrs: { "aria-label": "Battle report" } },
    el("span", { className: "eyebrow" }, "Battle report"),
    el("h1", { className: `fell outcome outcome-${model.outcome}` }, model.title),
    el("p", { className: "lede" }, model.summary),
    el(
      "div",
      { className: "stack" },
      ...model.facts.map((fact) =>
        el("div", { className: "spread" }, el("span", { className: "muted" }, fact.label), el("span", {}, fact.value)),
      ),
    ),
    model.abilities.length > 0 &&
      el(
        "div",
        { className: "stack" },
        el("h2", { className: "fell" }, "Abilities that took effect"),
        ...model.abilities.map((ability) =>
          el(
            "div",
            { className: "spread" },
            el("span", { className: "name" }, ability.name),
            el("span", { className: "muted small" }, ability.when),
          ),
        ),
      ),
    model.underdog &&
      el(
        "div",
        { className: "box box-gold", attrs: { "data-testid": "underdog" } },
        el(
          "div",
          { className: "spread baseline" },
          el("h2", { className: "fell gold" }, "Underdog bonus"),
          el("span", { className: "gold" }, model.underdog.amount),
        ),
        el("p", { className: "small" }, model.underdog.text),
      ),
  );
}

function fatesPanel(model: AftermathScreenModel): HTMLElement {
  return el(
    "main",
    { className: "panel main" },
    el(
      "div",
      { className: "spread baseline" },
      el("h2", { className: "fell big" }, "Who came back, and how"),
      el("span", { className: "muted" }, "Injuries are rolled for every fighter taken out"),
    ),
    el(
      "table",
      { className: "ready num", attrs: { "data-testid": "fates" } },
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          ...["Fighter", "Taken out", "Injury roll", "Experience", "Outcome"].map((label) =>
            el("th", { attrs: { scope: "col" } }, label),
          ),
        ),
      ),
      el(
        "tbody",
        {},
        ...model.fighters.map((row) =>
          el(
            "tr",
            { attrs: { "data-fighter": row.fighterId } },
            el("th", { attrs: { scope: "row" } }, row.name),
            el("td", {}, row.takenOut),
            el("td", {}, row.injury),
            el("td", { className: "right" }, row.experience),
            el("td", { className: `tone-${row.tone}` }, row.result),
          ),
        ),
      ),
    ),
  );
}

function lootPanel(model: AftermathScreenModel, emit: Emit): HTMLElement {
  const back = actionButton(model.continue, emit, "button button-primary button-wide");
  back.append(icon(ARROW_ICON, 18));
  return el(
    "aside",
    { className: "panel side", attrs: { "aria-label": "Loot" } },
    el("h2", { className: "fell" }, "Loot carried off"),
    model.loot.length === 0 ? el("p", { className: "muted" }, "Nothing was carried off.") : null,
    ...model.loot.map((line) =>
      el(
        "div",
        { className: "box spread" },
        el(
          "div",
          { className: "stack" },
          el("span", { className: "name" }, line.name),
          el("span", { className: "muted small" }, line.detail),
        ),
        el("span", { className: "gold" }, line.amount),
      ),
    ),
    el(
      "div",
      { className: "spread total" },
      el("span", {}, model.totalLabel),
      el("span", { className: "gold", attrs: { "data-testid": "aftermath-total" } }, model.total),
    ),
    el("p", { className: "muted" }, model.upkeepNote),
    el("div", { className: "side-actions" }, back),
  );
}
