import type { AbilityDefinition } from "../../domain/model/abilities";
import type { EquipmentDefinition } from "../../domain/model/equipment";
import type { Theme } from "../../domain/model/theme";
import { BATTLEFIELD } from "./battlefield";
import { STARTING_FUNDS, USUAL_WAGE, WAGE_RISE } from "./economy";
import { PARTS } from "./parts";
import { HELLMOUTH_CAMP } from "./home";
import { LANDSKNECHTS } from "./landsknechts";
import { MAD_MEGS_MOB } from "./madMegsMob";
import abilities from "./content/abilities.json";
import equipment from "./content/equipment.json";
import foes from "./content/foes.json";
import missions from "./content/missions.json";

/** The first theme: mortal warbands raiding Hell for loot. */
export const LOOTING_HELL: Theme = {
  id: "looting-hell",
  name: "Looting Hell",
  startingFunds: STARTING_FUNDS,
  wage: USUAL_WAGE,
  wageRise: WAGE_RISE,
  skin: {
    homeName: "Camp at the Hellmouth",
    homeShortName: "Camp",
    homeTagline: "Buildings stay between raids. Upkeep and wages are paid once for each mission, never by the day.",
    improvementNoun: "building",
    currencyName: "gold",
    phaseNames: { camp: "Camp", board: "Missions" },
    musterHeading: "Who goes down?",
    setOutLabel: "Through the gate",
  },
  home: HELLMOUTH_CAMP,
  missions,
  foes,
  // The first is the warband a new campaign starts with.
  warbandTypes: [MAD_MEGS_MOB, LANDSKNECHTS],
  // JSON gives what a weapon shoots, and a cost's kind, as any text; the theme check refuses one the game doesn't know.
  equipment: equipment as readonly EquipmentDefinition[],
  abilities: abilities as readonly AbilityDefinition[],
  loot: [
    { id: "mammons-gold", name: "Mammon's gold", kind: "currency" },
    { id: "toe-of-st-servatius", name: "Toe of St. Servatius", kind: "item", price: 250 },
    { id: "gilded-lead-cloak", name: "Gilded lead cloak", kind: "item", price: 120 },
    { id: "devils-ledger-page", name: "Page from a devil's ledger", kind: "item", price: 80 },
  ],
  rivals: ["the Malebranche", "the hypocrites' procession", "a landsknecht company", "the mendicant friars"],
  battlefield: BATTLEFIELD,
  parts: PARTS,
};
