import type { AbilityGrant } from "../../domain/model/abilities";
import { ruleOf } from "../../domain/model/abilities";
import type { CampaignState } from "../../domain/model/campaign";
import { levelOf } from "../../domain/model/fighter";
import type { Refusal } from "../../domain/model/refusal";
import { findDead, findFighter } from "../../domain/model/warband";
import type { CampaignContext } from "../campaignContext";
import { missionsMissed } from "../queries";
import type { AbilityModel } from "../view/viewModel";

const MINUS = "−";
const SECONDS_A_MINUTE = 60;
const MINUTES_AN_HOUR = 60;

const NUMBERS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** The way home, such as "Back to camp". */
export function backHome(context: CampaignContext): string {
  return `Back to ${context.theme.skin.phaseNames.camp.toLowerCase()}`;
}

/** "25 gold". */
export function money(amount: number, context: CampaignContext): string {
  return `${amount} ${context.theme.skin.currencyName}`;
}

/** A small number as it is written within a sentence, such as "three"; a larger one in figures. */
export function inWords(count: number): string {
  return NUMBERS[count] ?? String(count);
}

/** "25", or "−5 to 60" when it may come to anything between. */
export function amountOrRange(least: number, most: number): string {
  const words = (amount: number) => (amount < 0 ? `${MINUS}${Math.abs(amount)}` : String(amount));
  return least === most ? words(least) : `${words(least)} to ${words(most)}`;
}

/** "+25" or "−18". */
export function signed(amount: number): string {
  return amount < 0 ? `${MINUS}${Math.abs(amount)}` : `+${amount}`;
}

/** "+25 gold" or "−18 gold": what comes in or goes out. */
export function signedMoney(amount: number, context: CampaignContext): string {
  return `${signed(amount)} ${context.theme.skin.currencyName}`;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** How long something took, in its two largest units: "45 s", "12 min", "2 h 5 min". */
export function duration(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_A_MINUTE);
  if (minutes === 0) return `${seconds} s`;
  const hours = Math.floor(minutes / MINUTES_AN_HOUR);
  return hours === 0 ? `${minutes} min` : `${hours} h ${minutes % MINUTES_AN_HOUR} min`;
}

/** The level of a fighter who has advanced so many times: 1 for one who hasn't yet. */
export const levelAfter = (advances: number): number => levelOf({ advances });

/** "Level 1" for a fighter who hasn't advanced yet, and one more for each time they have. */
export function fighterLevel(advances: number): string {
  return `Level ${levelAfter(advances)}`;
}

/** How far a campaign has come, such as "After 4 battles". */
export function campaignTime(battlesPlayed: number): string {
  return battlesPlayed === 0 ? "Before the first battle" : `After ${plural(battlesPlayed, "battle", "battles")}`;
}

/** Things and how many of each, such as "Rioter ×3, Trull ×1". */
export function counted(times: Iterable<readonly [string, number]>): string {
  return [...times].map(([name, count]) => `${name} ×${count}`).join(", ");
}

/** Several in a sentence: "the bell", "the bell and the book", "the bell, the book and the candle". */
export function listed(names: readonly string[]): string {
  const [last, ...before] = names.toReversed();
  return before.length === 0 ? (last ?? "") : `${before.toReversed().join(", ")} and ${last}`;
}

export function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** As within a sentence. */
export function uncapitalised(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** "Misses 2 missions", for a wound that takes so many to mend: fewer with a field hospital. */
export function missesMissions(battlesToMiss: number, state: CampaignState, context: CampaignContext): string {
  return `Misses ${plural(missionsMissed(context, state, battlesToMiss), "mission", "missions")}`;
}

export function improvementName(context: CampaignContext, improvementId: string): string {
  return context.theme.home.improvements.find((improvement) => improvement.id === improvementId)?.name ?? improvementId;
}

export function missionName(context: CampaignContext, missionId: string): string {
  return context.missions.mission(missionId)?.name ?? missionId;
}

export function fighterName(state: CampaignState, fighterId: string): string {
  return (findFighter(state.warband, fighterId) ?? findDead(state.warband, fighterId))?.name ?? "That fighter";
}

export function injuryName(context: CampaignContext, injuryId: string): string {
  return context.ruleset.injuries.find((injury) => injury.id === injuryId)?.name ?? injuryId;
}

export function abilityName(context: CampaignContext, abilityId: string): string {
  return context.theme.abilities.find((ability) => ability.id === abilityId)?.name ?? abilityId;
}

/** Abilities by their names, what each does, and from which level on somebody has those they don't at this one yet; one the theme doesn't know is left out. */
export function abilitiesOf(context: CampaignContext, grants: readonly AbilityGrant[], level = 1): readonly AbilityModel[] {
  return grants.flatMap(({ id, params, fromLevel = 1 }) => {
    const ability = context.theme.abilities.find((candidate) => candidate.id === id);
    return ability ? [{ name: ability.name, rule: ruleOf(ability, params), from: fromLevel > level ? `From level ${fromLevel}` : null }] : [];
  });
}

export function equipmentName(context: CampaignContext, equipmentId: string): string {
  return context.theme.equipment.find((item) => item.id === equipmentId)?.name ?? equipmentId;
}

/** What a level of hell is called, for a band that has got into it: nobody else is to know. */
export function levelName(context: CampaignContext, levelId: string): string {
  return context.theme.hell?.find(({ id }) => id === levelId)?.name ?? levelId;
}

export function lootName(context: CampaignContext, lootId: string): string {
  return context.theme.loot.find((loot) => loot.id === lootId)?.name ?? lootId;
}

/** What a loot is called within a sentence, with its article. */
export function carriedName(context: CampaignContext, lootId: string): string {
  return context.theme.loot.find((loot) => loot.id === lootId)?.carried?.name ?? uncapitalised(lootName(context, lootId));
}

export function statLabel(context: CampaignContext, statId: string): string {
  return context.ruleset.stats.find((stat) => stat.id === statId)?.label ?? statId;
}

/** A sentence a player can read for any refusal. */
export function describeRefusal(refusal: Refusal, state: CampaignState, context: CampaignContext): string {
  switch (refusal.code) {
    case "insufficientFunds":
      return `Too dear: it costs ${money(refusal.cost, context)} and you have ${money(refusal.balance, context)}.`;
    case "maxLevel":
      return "Already at its highest level.";
    case "prerequisite":
      return `Needs ${improvementName(context, refusal.improvementId)}, level ${refusal.level}.`;
    case "exclusive":
      return `Ruled out by ${improvementName(context, refusal.takenBy)}.`;
    case "capacity":
      return `Needs ${refusal.needed} capacity; ${refusal.free} free.`;
    case "notHireable":
      return "That kind of fighter can't be hired.";
    case "notRecovering":
      return `${fighterName(state, refusal.fighterId)} needs no healing.`;
    case "notHealable":
      return `${fighterName(state, refusal.fighterId)} can't be healed.`;
    case "unknownFighter":
      return "That fighter isn't in the warband.";
    case "unknownImprovement":
      return `There is no such ${context.theme.skin.improvementNoun}.`;
    case "notBuilt":
      return `${improvementName(context, refusal.improvementId)} isn't built.`;
    case "nobodyForIt":
      return `Nobody is here who could run ${improvementName(context, refusal.improvementId)}.`;
    case "lacksThing":
      return `Needs ${carriedName(context, refusal.lootId)} out of Hell first.`;
    case "rosterFull":
      return `No free places: the warband holds ${refusal.capacity}.`;
    case "wagesOwed":
      return `Your fighters are owed ${money(refusal.amount, context)} in wages: pay them first.`;
    case "underConstruction":
      return `Still being built: ready after ${plural(refusal.missionsLeft, "mission", "missions")}.`;
    case "unknownMission":
      return "That mission isn't on offer.";
    case "unknownWay":
      return "Nobody knows of a way there.";
    case "wayBarred":
      return `Needs the ${lootName(context, refusal.lootId)}.`;
    case "noPlaceForRelic":
      return `Build the ${improvementName(context, refusal.improvementId)} first: a relic needs a place to lie.`;
    case "noHomeYet":
      return `There is no ${context.theme.skin.homeShortName.toLowerCase()} yet: win this fight first.`;
    case "nobodyFit":
      return "Nobody is fit to fight.";
    case "wrongPhase":
      return `That can't be done during the ${refusal.actual}.`;
    case "notEligible":
      return `${fighterName(state, refusal.fighterId)} can't fight yet.`;
    case "emptyMuster":
      return "Choose at least one fighter.";
    case "invalidReport":
      return `The battle report was rejected: ${refusal.reason}.`;
    case "namelessMoment":
      return "Give the moment a name first.";
    case "invalidAmount":
      return `${refusal.amount} isn't an amount that can be added.`;
    case "unknownStatus":
      return "There is no such status.";
    case "unknownMilestone":
      return "There is nothing like that for the band to have.";
    case "takesNoWage":
      return `${fighterName(state, refusal.fighterId)} takes no wage.`;
    case "fighterDead":
      return `${fighterName(state, refusal.fighterId)} is dead.`;
  }
}
