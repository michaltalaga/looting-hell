import type { MissionDefinition } from "./mission";

/** What bars the way down to a level of hell, and the relic that opens it: some loot a band keeps, named and seen as that everywhere. */
export interface HellBarrier {
  /** What it is, as a sentence. */
  readonly words: string;
  /** Why the relic opens this way, as a sentence. */
  readonly why: string;
  /** The loot the relic is, by id, which a band has to keep to go further. */
  readonly lootId: string;
  /** So many different raids a band has done on the level above before it finds the way down here. */
  readonly foundAfter: number;
}

/** A part of a level where devils do one kind of work. The place stays; what is going on there changes, and with it who is about and what there is to take: one of its raids at a time. */
export interface HellDistrict {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  /** Missions that nobody asked for: all they bring is what the band carries out. The first is the easiest. */
  readonly raids: readonly MissionDefinition[];
}

/** One level of hell. Content, as data; the first in the list is right behind the gate. */
export interface HellLevel {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  /** None: anybody may go there. */
  readonly barrier?: HellBarrier;
  readonly districts: readonly HellDistrict[];
}

/** Every raid there is in hell, on any level. */
export function raidsOf(levels: readonly HellLevel[]): readonly MissionDefinition[] {
  return levels.flatMap(({ districts }) => districts.flatMap(({ raids }) => raids));
}
