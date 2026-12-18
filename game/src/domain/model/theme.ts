import type { AbilityDefinition } from "./abilities";
import type { ArtStyle } from "./artStyle";
import type { BattlefieldContent } from "./battlefield";
import type { EquipmentDefinition } from "./equipment";
import type { HomeDefinition } from "./home";
import type { PartDefinition } from "./look";
import type { LootDefinition } from "./loot";
import type { WarbandType } from "./warband";

/** A theme's words for things. Shared code never hard-codes these. */
export interface ThemeSkin {
  readonly homeName: string;
  readonly homeShortName: string;
  readonly homeTagline: string;
  readonly improvementNoun: string;
  readonly currencyName: string;
  readonly phaseNames: Readonly<Record<"aftermath" | "camp" | "muster", string>>;
  readonly rosterHeading: string;
  readonly musterHeading: string;
}

/**
 * A theme is a provider. It supplies the home's shape (as data), the warband types,
 * the content its effects and abilities refer to, and the skin.
 */
export interface Theme {
  readonly id: string;
  readonly name: string;
  readonly skin: ThemeSkin;
  readonly startingFunds: number;
  readonly home: HomeDefinition;
  readonly warbandTypes: readonly WarbandType[];
  readonly equipment: readonly EquipmentDefinition[];
  readonly abilities: readonly AbilityDefinition[];
  readonly loot: readonly LootDefinition[];
  /** Names for opponents in battles fought without a real opponent. */
  readonly rivals: readonly string[];
  /** The props and terrain types its battlefields are made from. */
  readonly battlefield?: BattlefieldContent;
  /** The parts its fighters' looks hold, wear and carry. */
  readonly parts?: readonly PartDefinition[];
  /** Ways of drawing the game, each taken from a picture, to try until one is chosen. */
  readonly artStyles?: readonly ArtStyle[];
}
