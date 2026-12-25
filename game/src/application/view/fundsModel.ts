import type { CampaignState, LedgerEntry } from "../../domain/model/campaign";
import { wagesOwed } from "../../domain/model/fighter";
import { billTotal } from "../../domain/rules/ruleset";
import type { CampaignContext } from "../campaignContext";
import { upkeepBill } from "../queries";
import type { FundsModel, LedgerModel } from "./viewModel";
import { capitalised, fighterName, improvementName, lootName, money, signed } from "./words";

export function fundsModel(state: CampaignState, context: CampaignContext): FundsModel {
  return {
    label: money(state.funds, context),
    note: fundsNote(state, context),
    ledger: state.phase === "aftermath" ? null : ledgerModel(state, context),
    stash: state.warband.stash.map((item) => ({ name: lootName(context, item.lootId), amount: `×${item.amount}` })),
  };
}

function fundsNote(state: CampaignState, context: CampaignContext): string {
  switch (state.phase) {
    case "aftermath":
      return `${signed(state.lastAftermath?.fundsGained ?? 0)} from this mission`;
    case "camp":
    case "board":
      return `Arrived with ${state.ledger.opening}`;
    case "muster":
      return `Due after: ${billTotal(upkeepBill(context, state, state.musterSelection))}`;
  }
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
      ...state.ledger.entries.map((entry) => ({
        label: ledgerLabel(entry, state, context),
        amount: signed(entry.amount),
        tone: entry.amount < 0 ? ("ember" as const) : ("green" as const),
      })),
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
