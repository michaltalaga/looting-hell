import type { Theme } from "../../domain/model/theme";
import { HELLMOUTH_CAMP } from "./home";
import { MAD_MEGS_MOB } from "./madMegsMob";

/** The first theme: mortal warbands raiding Hell for loot. */
export const LOOTING_HELL: Theme = {
  id: "looting-hell",
  name: "Looting Hell",
  startingFunds: 120,
  skin: {
    homeName: "Camp at the Hellmouth",
    homeShortName: "Camp",
    homeTagline: "Buildings stay between raids. Upkeep is charged once for each battle you play, never by the day.",
    improvementNoun: "building",
    currencyName: "gold",
    phaseNames: { aftermath: "Aftermath", camp: "Camp", muster: "Muster" },
    rosterHeading: "The mob",
    musterHeading: "Who goes down?",
  },
  home: HELLMOUTH_CAMP,
  warbandTypes: [MAD_MEGS_MOB],
  equipment: [
    { id: "sword", name: "Sword" },
    { id: "breastplate", name: "Breastplate" },
    { id: "frying-pan", name: "Frying pan" },
    { id: "knife", name: "Knife" },
    { id: "great-sack", name: "Great sack" },
    { id: "ladle", name: "Ladle" },
    { id: "handbell", name: "Handbell", abilities: [{ id: "ring-the-bell" }] },
    { id: "mallet", name: "Mallet" },
    { id: "cleaver", name: "Cleaver" },
  ],
  abilities: [
    { id: "riot", name: "Riot", rule: "Once a battle, turn a crowd on the nearest enemy." },
    { id: "light-fingers", name: "Light fingers", rule: "Looters carry two loot tokens." },
    { id: "battle-cry", name: "Battle cry", rule: "Fighters near the leader ignore fear." },
    { id: "evil-eye", name: "Evil eye", rule: "One enemy in sight rerolls its next success." },
    { id: "ring-the-bell", name: "Ring the bell", rule: "Raise or lower attention by one." },
    { id: "tocsin", name: "Tocsin", rule: "Reroll one deployment roll." },
    { id: "hidden-in-the-crowd", name: "Hidden in the crowd", rule: "One fighter may deploy inside a crowd." },
    { id: "burning-relic", name: "Burning relic", rule: "One fighter's blows burn devils. Each use raises attention." },
  ],
  loot: [
    { id: "mammons-gold", name: "Mammon's gold", kind: "currency" },
    { id: "toe-of-st-servatius", name: "Toe of St. Servatius", kind: "item" },
    { id: "gilded-lead-cloak", name: "Gilded lead cloak", kind: "item" },
    { id: "devils-ledger-page", name: "Page from a devil's ledger", kind: "item" },
  ],
  rivals: ["the Malebranche", "the hypocrites' procession", "a landsknecht company", "the mendicant friars"],
};
