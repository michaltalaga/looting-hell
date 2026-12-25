import type { DebugModel, FundsModel, LedgerModel, StrategicViewModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { COIN_ICON, WRENCH_ICON, actionButton, el, icon } from "./elements";
import { HistoryTray } from "./historyTray";
import { Tray } from "./tray";
import "./debugTools.css";
import "./hud.css";

const DOOR_ICON = ["M13 4H5v16h8", "M10 12h10", "M16 8l4 4-4 4"];

/**
 * What floats over every screen between fights, in its top right corner: the band's gold, which opens the ledger,
 * debug mode's tools and the way back to earlier moments for a player allowed them, the options given, and the way out to the main menu.
 */
export class Hud {
  private readonly funds = new Tray("coffer");
  private readonly debug = new Tray("debug");
  private readonly history = new HistoryTray();
  private readonly options: readonly HTMLElement[];

  constructor(options: readonly HTMLElement[] = []) {
    this.options = options;
  }

  render(model: Pick<StrategicViewModel, "funds" | "debug" | "history" | "toMainMenu">, emit: Emit): HTMLElement {
    const toMainMenu = actionButton(model.toMainMenu, emit, "button button-small hud-menu");
    toMainMenu.prepend(icon(DOOR_ICON, 18));
    return el("div", { className: "hud" }, this.fundsTray(model.funds), model.debug && this.debugTray(model.debug, emit), model.history && this.history.render(model.history, emit), ...this.options, toMainMenu);
  }

  private fundsTray({ label, note, ledger, stash }: FundsModel): HTMLElement {
    const face = [
      el("span", { className: "coffer-token" }, icon(COIN_ICON)),
      el("span", { className: "funds", attrs: { "data-testid": "funds" } }, el("span", { className: "funds-amount" }, label), el("span", { className: "muted small" }, note)),
    ];
    return this.funds.render(ledger?.heading ?? label, face, ledger ? [ledgerTable(ledger), el("p", { className: "muted small" }, ledger.note), ...stashList(stash)] : []);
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
        ...ledger.rows.map((row) => el("tr", {}, el("th", { attrs: { scope: "row" } }, row.label), el("td", { className: `tone-${row.tone}` }, row.amount))),
      ),
      el(
        "tfoot",
        {},
        el("tr", {}, el("th", { attrs: { scope: "row" } }, ledger.totalLabel), el("td", { attrs: { "data-testid": "ledger-total" } }, ledger.total)),
      ),
    ),
  );
}
