import type { Intent } from "../../../application/view/intent";
import type { DebugModel, FundsModel, LedgerModel, StrategicViewModel } from "../../../application/view/viewModel";
import type { Child, PieceOf } from "../piece";
import { actionButton, box, cell, heading, icon, line, paragraph, row, rowName, rows, sum, table, tray } from "../pieces";
import { adminTools } from "./adminTools";
import { historyTray } from "./historyTray";
import "./hud.css";
import { SavedChoices } from "./savedChoices";

type Emit = (intent: Intent) => void;

/**
 * What floats over every screen between fights. In the top right corner the band's gold, which opens the ledger, and the
 * options; in the top left one, or beside what a screen says there, what only an admin is given: debug mode's tools,
 * with the relics and the missions the band has behind it, and the way back to earlier moments.
 */
export class Hud {
  private readonly milestones: SavedChoices;
  private readonly options: readonly Child[];

  /** `changed` has the screen shown again. */
  constructor(options: readonly Child[], changed: () => void) {
    this.options = options;
    this.milestones = new SavedChoices("milestone", changed);
  }

  piece({ funds, debug, history }: Pick<StrategicViewModel, "funds" | "debug" | "history">, emit: Emit): PieceOf<"part"> {
    return box({ name: "hud" }, (debug || history) && adminTools("hud-tools trays-left", debug && this.debugTray(debug, emit), history && historyTray(history, emit)), box({ name: "hud-corner" }, fundsTray(funds), ...this.options));
  }

  private debugTray({ heading, actions, milestones }: DebugModel, emit: Emit): PieceOf<"tray"> {
    const save = (milestoneIds: readonly string[]) => emit({ type: "setMilestones", milestoneIds });
    return tray({ name: "debug", heading, button: "admin", face: [icon("admin")] }, box({ name: "debug-actions" }, ...actions.map((action) => actionButton(action, emit, "other"))), ...(milestones ? this.milestones.pieces({ of: "band", ...milestones, save }) : []));
  }
}

function fundsTray({ amount, currency, perTurn, ledger, stash }: FundsModel): PieceOf<"tray"> {
  const face = [
    icon("gold-large", { label: currency }),
    line({ name: "funds-amount", marks: { testid: "funds" } }, amount),
    line({ name: `funds-per-turn tone-${perTurn.tone}`, marks: { testid: "per-turn" }, tip: perTurn.label }, `(${perTurn.amount})`),
  ];
  return tray({ name: "coffer", heading: ledger?.heading ?? currency, face }, ledger && ledgerTable(ledger), ledger && paragraph({ name: "muted small" }, ledger.note), ledger && stash.length > 0 && stashList(stash));
}

const stashList = (stash: FundsModel["stash"]): PieceOf<"part"> => box({ name: "stack stash" }, heading({ name: "heading" }, "Stash"), ...stash.map((item) => box({ name: "spread" }, line({}, item.name), line({ name: "muted" }, item.amount))));

const ledgerTable = (ledger: LedgerModel): PieceOf<"part"> =>
  box(
    { name: "stack ledger-sheet" },
    heading({ name: "heading" }, ledger.heading),
    table(
      { name: "ledger num", marks: { testid: "ledger" } },
      rows({}, ...ledger.rows.map(({ label, tone, amount }) => row({}, rowName({}, label), cell({ name: `tone-${tone}` }, amount)))),
      sum({}, row({}, rowName({}, ledger.totalLabel), cell({ marks: { testid: "ledger-total" } }, ledger.total))),
    ),
  );
