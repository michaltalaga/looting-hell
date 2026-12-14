import type { MusterChoiceModel, MusterScreenModel, RosterTableRowModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { actionButton, el, focusKey } from "./elements";

export function musterView(model: MusterScreenModel, emit: Emit): HTMLElement {
  return el(
    "div",
    { className: "screen muster", attrs: { "data-testid": "muster-screen" } },
    el(
      "aside",
      { className: "panel side", attrs: { "aria-label": "Choose fighters" } },
      el(
        "div",
        { className: "panel-heading" },
        el("h1", { className: "fell" }, model.heading),
        el("span", { className: "gold small" }, model.countLabel),
      ),
      el("div", { className: "choices" }, ...model.choices.map((choice) => choiceRow(choice, emit))),
      model.applied.length > 0 &&
        el(
          "div",
          { className: "box" },
          el("h2", { className: "fell" }, "Applied from home"),
          ...model.applied.map((line) => el("p", { className: "small" }, line)),
        ),
    ),
    el(
      "main",
      { className: "panel main" },
      el(
        "div",
        { className: "spread baseline" },
        el("h2", { className: "fell big" }, "Battle-ready roster"),
        el("span", { className: "muted" }, "Final stats, with everything from home already applied"),
      ),
      rosterTable(model),
      el(
        "div",
        { className: "spread baseline" },
        el("h2", { className: "fell" }, "Abilities passed to the battle"),
        el("span", { className: "muted" }, "The battle sees a name and a rule, never where it came from"),
      ),
      el(
        "div",
        { className: "abilities" },
        ...model.abilities.map((ability) =>
          el(
            "div",
            { className: "box ability" },
            el(
              "div",
              { className: "spread baseline" },
              el("span", { className: "ability-name" }, ability.name),
              el("span", { className: "muted small" }, ability.source),
            ),
            el("span", { className: "small" }, ability.rule),
          ),
        ),
      ),
      el(
        "div",
        { className: "muster-foot" },
        el(
          "p",
          { className: "muted" },
          "Until the 3D battle sends real reports, a simulated battle stands in. The campaign never schedules fights; it only reads the report.",
        ),
        actionButton(model.back, emit, "button button-quiet"),
        actionButton(model.fight, emit, "button button-primary"),
      ),
    ),
  );
}

function choiceRow(choice: MusterChoiceModel, emit: Emit): HTMLElement {
  const input = el("input", {
    attrs: { type: "checkbox", "data-focus": focusKey(choice.intent) },
    onChange: () => emit(choice.intent),
  });
  input.checked = choice.checked;
  input.disabled = !choice.enabled;
  return el(
    "label",
    { className: "choice", attrs: { "data-fighter": choice.fighterId } },
    input,
    el(
      "span",
      { className: "stack grow" },
      el("span", { className: "name" }, choice.name),
      el("span", { className: "muted small" }, choice.detail),
    ),
    choice.note && el("span", { className: "ember small" }, choice.note),
  );
}

function rosterTable(model: MusterScreenModel): HTMLElement {
  return el(
    "table",
    { className: "ready num", attrs: { "data-testid": "battle-roster" } },
    el(
      "thead",
      {},
      el(
        "tr",
        {},
        el("th", { attrs: { scope: "col" } }, "Fighter"),
        ...model.statHeaders.map((header) => el("th", { className: "right", attrs: { scope: "col" } }, header)),
        el("th", { attrs: { scope: "col" } }, "Gear"),
      ),
    ),
    el("tbody", {}, ...model.rows.map(tableRow)),
  );
}

function tableRow(row: RosterTableRowModel): HTMLElement {
  return el(
    "tr",
    { attrs: { "data-fighter": row.fighterId } },
    el("th", { attrs: { scope: "row" } }, row.name),
    ...row.values.map((value) => el("td", { className: value.boosted ? "right green" : "right" }, value.text)),
    el(
      "td",
      {},
      el(
        "span",
        { className: "gear" },
        ...row.gear.map((item) =>
          item.fromHome
            ? el("span", { className: "badge tone-green" }, `${item.name} · ${item.fromHome}`)
            : el("span", {}, item.name),
        ),
      ),
    ),
  );
}
