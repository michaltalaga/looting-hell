import type { AbilityDefinition } from "../../domain/model/abilities";
import type { Drollery } from "../../domain/model/drollery";
import type { EquipmentDefinition } from "../../domain/model/equipment";
import type { FindDefinition } from "../../domain/model/find";
import type { HellLevel } from "../../domain/model/hell";
import type { LootDefinition } from "../../domain/model/loot";
import type { MissionDefinition } from "../../domain/model/mission";
import type { PermitDefinition } from "../../domain/model/permit";
import type { Theme } from "../../domain/model/theme";
import { BATTLEFIELD } from "./battlefield";
import { STARTING_FUNDS, USUAL_WAGE, WAGE_RISE } from "./economy";
import { PARTS } from "./parts";
import { HELLMOUTH_CAMP } from "./home";
import { LANDSKNECHTS } from "./landsknechts";
import { MAD_MEGS_MOB } from "./madMegsMob";
import { VILLAGERS } from "./villagers";
import abilities from "./content/abilities.json";
import drolleries from "./content/drolleries.json";
import epitaphs from "./content/epitaphs.json";
import equipment from "./content/equipment.json";
import finds from "./content/finds.json";
import foes from "./content/foes.json";
import hell from "./content/hell.json";
import loot from "./content/loot.json";
import missions from "./content/missions.json";
import opening from "./content/opening.json";
import permits from "./content/permits.json";
import wrongPatient from "./content/wrongPatient.json";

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
    phaseNames: { camp: "Camp", board: "Missions", map: "Into Hell" },
    gateName: "The gate of Hell",
    noGames: "No warband of yours stands before Hell yet.",
    noMissions: "Nobody asks for anything now. There is still all of Hell to loot, behind the gate.",
    musterHeading: "Who goes down?",
    setOutLabel: "Through the gate",
    firstCampLabel: "Pitch camp",
  },
  home: HELLMOUTH_CAMP,
  missions: missions as readonly MissionDefinition[],
  opening: opening as MissionDefinition,
  hell: hell as readonly HellLevel[],
  clients: [...VILLAGERS.values()],
  foes,
  // The first is the warband a new campaign starts with.
  warbandTypes: [MAD_MEGS_MOB, LANDSKNECHTS],
  // JSON gives what a weapon shoots, a cost's kind, what a mission is about and what a loot is as any text; the theme check refuses one the game doesn't know.
  equipment: equipment as readonly EquipmentDefinition[],
  abilities: abilities as readonly AbilityDefinition[],
  loot: loot as readonly LootDefinition[],
  permits: permits as readonly PermitDefinition[],
  mixUp: wrongPatient,
  pack: "backpack",
  rivals: ["the Malebranche", "the hypocrites' procession", "a landsknecht company", "the mendicant friars"],
  battlefield: BATTLEFIELD,
  parts: PARTS,
  drolleries: drolleries as readonly Drollery[],
  epitaphs,
  finds: finds as readonly FindDefinition[],
};
