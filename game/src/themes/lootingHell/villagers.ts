import type { FigureRecord } from "./figures";

/** Somebody who lives in the camp and is not of its band, as the game knows them. Where they stand is said by what they look after: a building, a gathering place or the cemetery. */
interface VillagerRecord {
  readonly id: string;
  readonly name: string;
  readonly trade: string;
  readonly work: string;
  readonly sayings: readonly string[];
  readonly lendsAHand: boolean;
  /** What they bring into what goes on in the camp, by name. */
  readonly components?: Readonly<Record<string, unknown>>;
}

/** The same as their file holds them: most lend no hand, and their figure is there whole. */
interface VillagerFile extends Omit<VillagerRecord, "lendsAHand"> {
  readonly lendsAHand?: boolean;
  readonly figure: FigureRecord;
}

const FILES = Object.values(import.meta.glob<VillagerFile>("./content/villagers/*.json", { eager: true, import: "default" }));

/** Everybody who lives in some warband's camp, by id. */
export const VILLAGERS: ReadonlyMap<string, VillagerRecord> = new Map(FILES.map(({ id, name, trade, work, sayings, lendsAHand = false, components }) => [id, { id, name, trade, work, sayings, lendsAHand, ...(components && { components }) }]));
/** What each of them looks like: their models are filed under their own id. */
export const VILLAGER_FIGURES: readonly FigureRecord[] = FILES.map(({ figure }) => figure);
