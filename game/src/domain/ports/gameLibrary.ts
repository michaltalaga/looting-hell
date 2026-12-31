import type { CampaignStep } from "../chronicle";
import type { CampaignState } from "../model/campaign";
import type { Fighter } from "../model/fighter";
import { isRecovering } from "../model/fighter";

/** One of a saved game's band, with what it takes to show them. */
export interface SavedFighter extends Pick<Fighter, "name" | "recruitId" | "leadsAs" | "swappedFor"> {
  readonly recovering: boolean;
  /** The injuries they carry for good, by id; not known in an older save. */
  readonly lastingInjuries?: readonly string[];
}

/** What is told of a game without loading it. */
export interface GameSummary {
  readonly warbandTypeId: string;
  readonly warbandName: string;
  readonly battlesPlayed: number;
  readonly funds: number;
  readonly band: readonly SavedFighter[];
}

export function summaryOf({ warband, funds }: CampaignState): GameSummary {
  return {
    warbandTypeId: warband.typeId,
    warbandName: warband.name,
    battlesPlayed: warband.battlesPlayed,
    funds,
    band: warband.fighters.map(savedFighter),
  };
}

function savedFighter(fighter: Fighter): SavedFighter {
  const { name, recruitId, leadsAs, swappedFor, lastingInjuries } = fighter;
  return { name, recruitId, ...(leadsAs ? { leadsAs } : {}), ...(swappedFor ? { swappedFor } : {}), recovering: isRecovering(fighter), lastingInjuries };
}

/** One of the player's saved games, as the list of games shows it. */
export interface SavedGame extends Omit<GameSummary, "funds"> {
  readonly id: string;
  /** Null for a game too old to be read. */
  readonly funds: number | null;
  /** When it was last saved, in milliseconds since 1970. */
  readonly savedAt: number;
}

/** A save was refused: the game has been played on elsewhere since it was loaded, such as in another tab. */
export class GamePlayedElsewhere extends Error {
  constructor() {
    super("The game has been played on elsewhere");
  }
}

/** The player's saved games, wherever they are kept. Every call can fail, such as when the store can't be reached. */
export interface GameLibrary {
  /** Every saved game, the one played last first. */
  list(): Promise<readonly SavedGame[]>;
  /** Keeps a new game and resolves to its id. */
  create(state: CampaignState): Promise<string>;
  /** A saved game's state, or null when there is no such game or it was saved by an older version. */
  load(id: string): Promise<CampaignState | null>;
  /** Keeps a game as it is now, with the steps made since the last save. Fails with `GamePlayedElsewhere` when others were kept in their place. */
  save(id: string, state: CampaignState, steps: readonly CampaignStep[]): Promise<void>;
  /** Every step of a game so far, in order. */
  steps(id: string): Promise<readonly CampaignStep[]>;
  remove(id: string): Promise<void>;
}
