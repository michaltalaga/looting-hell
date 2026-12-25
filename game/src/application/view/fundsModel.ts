import type { CampaignState, LedgerEntry } from "../../domain/model/campaign";
import { wagesOwed } from "../../domain/model/fighter";
import { billTotal } from "../../domain/rules/ruleset";
import type { CampaignContext } from "../campaignContext";
import { upkeepBill } from "../queries";
import type { FundsModel, LedgerModel, LedgerRowModel } from "./viewModel";
import { capitalised, fighterName, improvementName, lootName, money, signed } from "./words";

export function fundsModel(state: CampaignState, context: CampaignContext): FundsModel {
  return {
    amount: String(state.funds),
    currency: context.theme.skin.currencyName,
    perTurn: perTurnModel(state, context),
    ledger: state.phase === "aftermath" ? null : ledgerModel(state, context),
    stash: state.warband.stash.map((item) => ({ name: lootName(context, item.lootId), amount: `×${item.amount}` })),
  };
}

/** The buildings' keep and the wages of a band that all stays in camp: the least a turn costs. */
function perTurnModel(state: CampaignState, context: CampaignContext): LedgerRowModel {
  return ledgerRow("Each turn, with nobody sent out", -billTotal(upkeepBill(context, state, [])));
}

/** A sum that comes in or goes out: green for a gain, red for a loss. */
function ledgerRow(label: string, amount: number): LedgerRowModel {
  return { label, amount: signed(amount), tone: amount < 0 ? "ember" : "green" };
}

function ledgerModel(state: CampaignState, context: CampaignContext): LedgerModel {
  const everyone = state.warband.fighters.map((fighter) => fighter.id);
  const allStay = upkeepBill(context, state, []);
  const allGo = upkeepBill(context, state, everyone);
  const owed = wagesOwed(state.warband.fighters);
  return {
    heading: "Ledger",
    rows: [
      { label: "When you arrived", amount: String(state.ledger.opening), tone: "plain" },
      ...state.ledger.entries.map((entry) => ledgerRow(ledgerLabel(entry, state, context), entry.amount)),
    ],
    totalLabel: "In the coffer now",
    total: String(state.funds),
    note: [
      `Each mission costs ${money(allStay.buildings, context)} for the buildings, and ${allStay.wages}${allGo.wages > allStay.wages ? `–${allGo.wages}` : ""} in wages by who goes.`,
      ...(owed > 0 ? [`Your fighters are owed ${money(owed, context)}: it is paid first after the next mission, and until then nobody is hired and nothing is built.`] : []),
    ].join(" "),
  };
}

function ledgerLabel(entry: LedgerEntry, state: CampaignState, context: CampaignContext): string {
  const subject = entry.subjectId ?? "";
  switch (entry.kind) {
    case "upkeep":
      return "Upkeep";
    case "wages":
      return "Wages";
    case "hire":
      return `Hire ${fighterName(state, subject)}`;
    case "heal":
      return `Heal ${fighterName(state, subject)}`;
    case "raise":
      return `${capitalised(context.theme.skin.improvementNoun)}: ${improvementName(context, subject)}`;
    case "salvage":
      return `Torn down: ${improvementName(context, subject)}`;
    case "loot":
      return "Loot";
    case "prize":
      return "The mission's prize";
    case "underdog":
      return "Against the odds";
    case "grant":
      return "Added in debug mode";
  }
}
