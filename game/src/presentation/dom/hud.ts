import type { DebugModel, FundsModel, LedgerModel, StrategicViewModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { adminMark, adminTools, adminTray } from "./adminTools";
import { actionButton, el } from "./elements";
import { withGold } from "./goldText";
import { goldIcon } from "./paintedIcons";
import { HistoryTray } from "./historyTray";
import { SavedChoices } from "./savedChoices";
import { Tray } from "./tray";
import "./hud.css";

/**
 * What floats over every screen between fights. In the top right corner the band's gold, which opens the ledger, and the
 * options; in the top left one, or beside what a screen says there, what only an admin is given: debug mode's tools,
 * with the relics and the missions the band has behind it, and the way back to earlier moments.
 */
export class Hud {
  private readonly funds = new Tray("coffer");
  private readonly debug = adminTray("debug");
  private readonly milestones = new SavedChoices("milestone");
  private readonly history = new HistoryTray();
  private readonly options: readonly HTMLElement[];

  constructor(options: readonly HTMLElement[] = []) {
    this.options = options;
  }

  render({ funds, debug, history }: Pick<StrategicViewModel, "funds" | "debug" | "history">, emit: Emit): HTMLElement {
    const tools = [...(debug ? [this.debugTray(debug, emit)] : []), ...(history ? [this.history.render(history, emit)] : [])];
    return el("div", { className: "hud" }, tools.length > 0 && adminTools("hud-tools trays-left", ...tools), el("div", { className: "hud-corner" }, this.fundsTray(funds), ...this.options));
  }

  private fundsTray({ amount, currency, perTurn, ledger, stash }: FundsModel): HTMLElement {
    const face = [
      goldIcon("large", currency),
      el("span", { className: "funds-amount", attrs: { "data-testid": "funds" } }, amount),
      el("span", { className: `funds-per-turn tone-${perTurn.tone}`, attrs: { "data-testid": "per-turn", title: perTurn.label } }, `(${perTurn.amount})`),
    ];
    return this.funds.render(ledger?.heading ?? currency, face, ledger ? [ledgerTable(ledger), el("p", { className: "muted small" }, ...withGold(ledger.note)), ...stashList(stash)] : []);
  }

  private debugTray({ heading, actions, milestones }: DebugModel, emit: Emit): HTMLElement {
    const save = (milestoneIds: readonly string[]) => emit({ type: "setMilestones", milestoneIds });
    return this.debug.render(heading, [adminMark()], [el("div", { className: "debug-actions" }, ...actions.map((action) => actionButton(action, emit, "other"))), ...(milestones ? this.milestones.render({ of: "band", ...milestones, save }) : [])]);
  }
}

function stashList(stash: FundsModel["stash"]): HTMLElement[] {
  if (stash.length === 0) return [];
  return [
    el("div", { className: "stack" }, el("h3", { className: "heading" }, "Stash"), ...stash.map((item) => el("div", { className: "spread" }, el("span", {}, item.name), el("span", { className: "muted" }, item.amount)))),
  ];
}

function ledgerTable(ledger: LedgerModel): HTMLElement {
  return el(
    "div",
    { className: "stack" },
    el("h3", { className: "heading" }, ledger.heading),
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
