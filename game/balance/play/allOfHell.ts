import type { HellLevel } from "../../src/domain/model/hell.ts";
import type { HellMap } from "../../src/domain/rules/hellMap.ts";

/** Hell with every level open and all that ever goes on there going on at once, so that a band can be tried on any of it. */
export function allOfHell(levels: readonly HellLevel[] = []): HellMap {
  const known = { levels: levels.map((level) => ({ level, districts: level.districts.flatMap((district) => district.raids.map((raid) => ({ district, raid }))) })), below: null };
  return { knownTo: () => known };
}
