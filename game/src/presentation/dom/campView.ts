import type {
  CampScreenModel,
  ImprovementCardModel,
  LedgerModel,
  RosterRowModel,
} from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { ARROW_ICON, JAW_ICON, actionButton, badge, el, icon } from "./elements";

export function campView(model: CampScreenModel, emit: Emit): HTMLElement {
  return el(
    "div",
    { className: "screen camp", attrs: { "data-testid": "camp-screen" } },
    rosterPanel(model, emit),
    homePanel(model, emit),
    ledgerPanel(model, emit),
  );
}

function rosterPanel(model: CampScreenModel, emit: Emit): HTMLElement {
  return el(
    "aside",
    { className: "panel side", attrs: { "aria-label": "Roster" } },
    el(
      "div",
      { className: "panel-heading" },
      el("h2", { className: "fell" }, model.rosterHeading),
      el("span", { className: "muted small" }, model.placesLabel),
    ),
    el("ul", { className: "roster" }, ...model.roster.map((row) => rosterRow(row, emit))),
    el("div", { className: "hires" }, ...model.hires.map((hire) => actionButton(hire, emit, "button button-quiet"))),
  );
}

function rosterRow(row: RosterRowModel, emit: Emit): HTMLElement {
  return el(
    "li",
    { className: "roster-row", attrs: { "data-fighter": row.fighterId } },
    el(
      "div",
      { className: "stack" },
      el("span", { className: "name" }, row.name),
      el("span", { className: "muted small" }, row.detail),
    ),
    el(
      "div",
      { className: "row-end" },
      row.badge && badge(row.badge),
      row.action && actionButton(row.action, emit, "button button-small"),
    ),
  );
}

function homePanel(model: CampScreenModel, emit: Emit): HTMLElement {
  return el(
    "main",
    { className: "panel main" },
    el(
      "div",
      { className: "home-heading" },
      el("span", { className: "jaw" }, icon(JAW_ICON, 64)),
      el(
        "div",
        { className: "stack" },
        el("h1", { className: "fell" }, model.homeName),
        el("p", { className: "lede" }, model.tagline),
      ),
      el("div", { className: "legend" }, ...model.legend.map(badge)),
    ),
    model.capacityLabel && el("p", { className: "muted" }, model.capacityLabel),
    el("div", { className: "improvements" }, ...model.improvements.map((card) => improvementCard(card, emit))),
  );
}

function improvementCard(card: ImprovementCardModel, emit: Emit): HTMLElement {
  return el(
    "article",
    {
      className: `card status-${card.status}`,
      attrs: { "data-improvement": card.improvementId, "aria-label": card.name },
    },
    el(
      "div",
      { className: "card-top" },
      el("h3", { className: "fell" }, card.name),
      el("span", { className: "muted small" }, card.kindName),
    ),
    el(
      "div",
      { className: "pips", attrs: { "aria-label": card.levelLabel } },
      ...Array.from({ length: card.maxLevel }, (_, index) =>
        el("span", { className: index < card.level ? "pip pip-on" : "pip" }),
      ),
      el("span", { className: "muted small" }, card.levelLabel),
    ),
    el("div", { className: "tags" }, ...card.tags.map(badge)),
    el("p", { className: "summary" }, card.summary),
    card.next &&
      el("p", { className: card.status === "locked" || card.status === "dormant" ? "next warn" : "next" }, card.next),
    el(
      "div",
      { className: "card-foot" },
      el("span", { className: "muted small" }, card.upkeepLabel),
      card.action
        ? actionButton(card.action, emit, "button button-small")
        : el("span", { className: "muted small" }, "Highest level"),
    ),
  );
}

function ledgerPanel(model: CampScreenModel, emit: Emit): HTMLElement {
  return el(
    "aside",
    { className: "panel side", attrs: { "aria-label": "Ledger" } },
    ledgerTable(model.ledger),
    el("p", { className: "muted" }, model.ledger.note),
    model.stash.length > 0 &&
      el(
        "div",
        { className: "box" },
        el("h3", { className: "fell" }, "Stash"),
        ...model.stash.map((item) =>
          el(
            "div",
            { className: "spread" },
            el("span", {}, item.name),
            el("span", { className: "muted" }, item.amount),
          ),
        ),
      ),
    el(
      "div",
      { className: "side-actions" },
      wideButton(model.toMuster, emit),
      actionButton(model.newCampaign, emit, "button button-quiet"),
    ),
  );
}

function ledgerTable(ledger: LedgerModel): HTMLElement {
  return el(
    "div",
    { className: "stack" },
    el("h2", { className: "fell" }, ledger.heading),
    el(
      "table",
      { className: "ledger num", attrs: { "data-testid": "ledger" } },
      el(
        "tbody",
        {},
        ...ledger.rows.map((row) =>
          el(
            "tr",
            {},
            el("th", { attrs: { scope: "row" } }, row.label),
            el("td", { className: `tone-${row.tone}` }, row.amount),
          ),
        ),
      ),
      el(
        "tfoot",
        {},
        el(
          "tr",
          {},
          el("th", { attrs: { scope: "row" } }, ledger.totalLabel),
          el("td", { attrs: { "data-testid": "ledger-total" } }, ledger.total),
        ),
      ),
    ),
  );
}

function wideButton(action: CampScreenModel["toMuster"], emit: Emit): HTMLButtonElement {
  const button = actionButton(action, emit, "button button-primary button-wide");
  button.append(icon(ARROW_ICON, 18));
  return button;
}
