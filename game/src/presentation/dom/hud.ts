import type { DebugModel, FundsModel, LedgerModel, StrategicViewModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { WRENCH_ICON, actionButton, el, icon } from "./elements";
import { withGold } from "./goldText";
import { goldIcon } from "./paintedIcons";
import { HistoryTray } from "./historyTray";
import { Tray } from "./tray";
import "./debugTools.css";
import "./hud.css";

/**
 * What floats over every screen between fights. In the top right corner the band's gold, which opens the ledger, and the
 * options; in the top left one, out of a player's way, what only whoever makes the game is given: debug mode's tools and
 * the way back to earlier moments.
 */
export class Hud {
  private readonly funds = new Tray("coffer");
  private readonly debug = new Tray("debug");
  private readonly history = new HistoryTray();
  private readonly options: readonly HTMLElement[];

  constructor(options: readonly HTMLElement[] = []) {
    this.options = options;
  }

  render({ funds, debug, history }: Pick<StrategicViewModel, "funds" | "debug" | "history">, emit: Emit): HTMLElement {
    const tools = [...(debug ? [this.debugTray(debug, emit)] : []), ...(history ? [this.history.render(history, emit)] : [])];
    return el("div", { className: "hud" }, tools.length > 0 && el("div", { className: "hud-tools trays-left" }, ...tools), el("div", { className: "hud-corner" }, this.fundsTray(funds), ...this.options));
  }

  private fundsTray({ amount, currency, perTurn, ledger, stash }: FundsModel): HTMLElement {
    const face = [
      goldIcon("large", currency),
      el("span", { className: "funds-amount", attrs: { "data-testid": "funds" } }, amount),
      el("span", { className: `funds-per-turn tone-${perTurn.tone}`, attrs: { "data-testid": "per-turn", title: perTurn.label } }, `(${perTurn.amount})`),
    ];
    return this.funds.render(ledger?.heading ?? currency, face, ledger ? [ledgerTable(ledger), el("p", { className: "muted small" }, ...withGold(ledger.note)), ...stashList(stash)] : []);
  }

  private debugTray(model: DebugModel, emit: Emit): HTMLElement {
    return this.debug.render(model.heading, [icon(WRENCH_ICON, 18)], model.actions.map((action) => actionButton(action, emit, "button button-small")));
  }
}

function stashList(stash: FundsModel["stash"]): HTMLElement[] {
  if (stash.length === 0) return [];
  return [
    el("div", { className: "stack" }, el("h3", { className: "fell" }, "Stash"), ...stash.map((item) => el("div", { className: "spread" }, el("span", {}, item.name), el("span", { className: "muted" }, item.amount)))),
  ];
}

function ledgerTable(ledger: LedgerModel): HTMLElement {
  return el(
    "div",
    { className: "stack" },
    el("h3", { className: "fell" }, ledger.heading),
    el(
      "table",
      { className: "ledger num", attrs: { "data-testid": "ledger" } },
      el(
        "tbody",
        {},
        ...ledger.rows.map((row) => el("tr", {}, el("th", { attrs: { scope: "row" } }, row.label), el("td", { className: `tone-${row.tone}` }, ...withGold(row.amount)))),
      ),
      el(
        "tfoot",
        {},
        el("tr", {}, el("th", { attrs: { scope: "row" } }, ledger.totalLabel), el("td", { attrs: { "data-testid": "ledger-total" } }, ...withGold(ledger.total))),
      ),
    ),
  );
}
