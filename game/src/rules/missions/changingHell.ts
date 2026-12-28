import type { HellDistrict, HellLevel } from "../../domain/model/hell";
import type { MissionDefinition } from "../../domain/model/mission";
import type { Warband } from "../../domain/model/warband";
import { keeps } from "../../domain/model/warband";
import type { HellMap, LevelNow } from "../../domain/rules/hellMap";

/**
 * The default map of hell. A level is open to whoever keeps the relic that opens it, and nobody gets below one that is shut.
 * What goes on in a district changes with every mission the band goes on, wherever that is, and is never the same twice in a
 * row; each band meets the raids in an order of its own, but for the first, the easiest. It follows from the band alone, so nothing of it is saved.
 */
export class ChangingHell implements HellMap {
  private readonly levels: readonly HellLevel[];

  constructor(levels: readonly HellLevel[]) {
    this.levels = levels;
  }

  levelsFor(warband: Warband): readonly LevelNow[] {
    const firstShut = this.levels.findIndex(({ barrier }) => barrier && !(barrier.lootId && keeps(warband, barrier.lootId)));
    return this.levels.map((level, depth) => {
      const isOpen = firstShut < 0 || depth < firstShut;
      return { level, isOpen, districts: isOpen ? level.districts.flatMap((district) => nowIn(district, warband)) : [] };
    });
  }
}

function nowIn(district: HellDistrict, warband: Warband): LevelNow["districts"] {
  const raid = raidNow(district, warband);
  return raid ? [{ district, raid }] : [];
}

/** The raids come round one after another, so many further each time that all of them have their turn before the first is back. */
function raidNow({ id, raids }: HellDistrict, { id: bandId, battlesPlayed }: Warband): MissionDefinition | undefined {
  const strides = raids.map((_, by) => by).filter((by) => sharesNoFactor(by, raids.length));
  const stride = strides[numberFrom(`${bandId} ${id}`) % strides.length] ?? 0;
  return raids[(battlesPlayed * stride) % raids.length];
}

function sharesNoFactor(one: number, other: number): boolean {
  return other === 0 ? one === 1 : sharesNoFactor(other, one % other);
}

/** A whole number that a text always comes to, and hardly any other text. */
function numberFrom(text: string): number {
  return Array.from(text).reduce((sum, letter) => (sum * 31 + (letter.codePointAt(0) ?? 0)) % 1_000_003, 7);
}
