import type { HellDistrict, HellLevel } from "../../domain/model/hell";
import { raidsOf } from "../../domain/model/hell";
import type { MissionDefinition } from "../../domain/model/mission";
import type { Warband } from "../../domain/model/warband";
import { keeps } from "../../domain/model/warband";
import type { HellMap, HellNow, LevelNow, WayDown } from "../../domain/rules/hellMap";

/**
 * The default map of hell. A band finds the way down from a level by raiding there, and opens it for good with the relic it takes;
 * whoever has that relic already finds where it fits. What goes on in a district changes with every mission the band goes on,
 * wherever that is, and is never the same twice in a row; each band meets the raids in an order of its own, but for the first,
 * the easiest. All but the ways opened follows from the band alone, so nothing else of it is saved.
 */
export class ChangingHell implements HellMap {
  private readonly levels: readonly HellLevel[];

  constructor(levels: readonly HellLevel[]) {
    this.levels = levels;
  }

  knownTo(warband: Warband): HellNow {
    const { waysOpened = [] } = warband;
    const firstShut = this.levels.findIndex(({ id, barrier }) => barrier && !waysOpened.includes(id));
    const open = firstShut < 0 ? this.levels : this.levels.slice(0, firstShut);
    return {
      levels: open.map((level) => ({ level, districts: level.districts.flatMap((district) => nowIn(district, warband)) })),
      below: wayTo(this.levels[firstShut], open.at(-1), warband),
    };
  }
}

function wayTo(level: HellLevel | undefined, above: HellLevel | undefined, warband: Warband): WayDown | null {
  if (!level?.barrier) return null;
  const { missionsDone = [] } = warband;
  const raided = raidsOf(above ? [above] : []).filter(({ id }) => missionsDone.includes(id)).length;
  const canOpen = keeps(warband, level.barrier.lootId);
  return { levelId: level.id, barrier: level.barrier, isFound: canOpen || raided >= level.barrier.foundAfter, canOpen };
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
