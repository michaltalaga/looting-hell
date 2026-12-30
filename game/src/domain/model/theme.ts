import type { AbilityDefinition } from "./abilities";
import type { BattlefieldContent } from "./battlefield";
import type { ClientDefinition } from "./client";
import type { CustomsDefinition } from "./customs";
import type { Epitaphs } from "./death";
import type { Drollery } from "./drollery";
import type { EquipmentDefinition } from "./equipment";
import type { FoeType } from "./foe";
import type { HellLevel } from "./hell";
import { raidsOf } from "./hell";
import type { HomeDefinition } from "./home";
import type { PartDefinition } from "./look";
import type { LootDefinition } from "./loot";
import type { MixUp } from "./mixUp";
import type { MissionDefinition } from "./mission";
import type { PermitDefinition } from "./permit";
import type { Wage, WarbandType } from "./warband";

/** A theme's words for things. Shared code never hard-codes these. */
export interface ThemeSkin {
  readonly homeName: string;
  readonly homeShortName: string;
  readonly homeTagline: string;
  readonly improvementNoun: string;
  readonly currencyName: string;
  readonly phaseNames: Readonly<Record<"camp" | "board" | "map", string>>;
  /** What the way out of the camp is called that leads to the map. */
  readonly gateName: string;
  /** What is said where the player's games would be, before there is one. */
  readonly noGames: string;
  /** What is said where the missions would be, when there are none for the band. */
  readonly noMissions: string;
  readonly musterHeading: string;
  /** What the button says that takes the fighters picked into the mission's battle. */
  readonly setOutLabel: string;
  /** What the button says that leads to the band's first camp, once the fight a campaign opens with is won. */
  readonly firstCampLabel: string;
}

/**
 * A theme is a provider. It supplies the home's shape (as data), the warband types,
 * the content its effects and abilities refer to, and the skin.
 */
export interface Theme {
  readonly id: string;
  readonly name: string;
  readonly skin: ThemeSkin;
  /** What a warband starts with in its coffer, unless its type says otherwise. */
  readonly startingFunds: number;
  /** What a fighter is paid when their type names no wage of its own. */
  readonly wage: Wage;
  /** How much more a fighter is paid for each level they have gained. */
  readonly wageRise: Wage;
  /** Every building of the theme: shared ones, and those only some warband types may build. */
  readonly home: HomeDefinition;
  /** The special missions on offer between fights. */
  readonly missions: readonly MissionDefinition[];
  /** The fight a campaign may open with, before the band has any home, and never offered again; none: every campaign opens at home. */
  readonly opening?: MissionDefinition;
  /** The levels of hell where a band goes looting of its own accord, from the gate down; none: there is no such place. */
  readonly hell?: readonly HellLevel[];
  /** Whoever may have a mission done. */
  readonly clients?: readonly ClientDefinition[];
  /** Who guards them. */
  readonly foes: readonly FoeType[];
  readonly warbandTypes: readonly WarbandType[];
  readonly equipment: readonly EquipmentDefinition[];
  readonly abilities: readonly AbilityDefinition[];
  readonly loot: readonly LootDefinition[];
  /** What a band may be asked for a permit for. */
  readonly permits?: readonly PermitDefinition[];
  /** Hell's customs; none: nobody is ever asked. */
  readonly customs?: CustomsDefinition;
  /** What is shown and told once the bearers have taken one of the enemy for one of the band; none: they never do. */
  readonly mixUp?: MixUp;
  /** The prop that whoever has carried off something small has it in, seen on their back; none: it is seen nowhere. */
  readonly pack?: string;
  /** Names for opponents in battles fought without a real opponent. */
  readonly rivals: readonly string[];
  /** The props and terrain types its battlefields are made from. */
  readonly battlefield?: BattlefieldContent;
  /** What is funny in it, and turns up now and then. */
  readonly drolleries?: readonly Drollery[];
  /** What is written on the graves of its dead; none: nothing but a name. */
  readonly epitaphs?: Epitaphs;
  /** The parts its fighters' looks hold, wear and carry. */
  readonly parts?: readonly PartDefinition[];
}

/** Every mission a theme has, by whatever way a band gets to it: those on offer, the raids into hell and the one a campaign may open with. */
export function everyMissionOf({ missions, hell = [], opening }: Pick<Theme, "missions" | "hell" | "opening">): readonly MissionDefinition[] {
  return [...missions, ...raidsOf(hell), ...(opening ? [opening] : [])];
}
