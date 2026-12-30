import { describe, expect, it } from "vitest";
import { battlefieldOf, hexBattlefieldOf, inSize } from "../../../src/composition/battlefieldProviders";
import { distanceTo } from "../../../src/domain/battle/footprint";
import type { BattleObjective } from "../../../src/domain/contracts/battleEncounter";
import { guardCount } from "../../../src/domain/model/mission";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { GUARDED_GROUND } from "../../../src/rules/battle/tactics/guardedGround";
import { BATTLEFIELD } from "../../../src/themes/lootingHell/battlefield";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const RESCUE = LOOTING_HELL.missions.find(({ rescue }) => rescue)!;
const OBJECTIVE = RESCUE.objective as Extract<BattleObjective, { type: "bring" }>;
const FIELD = BATTLEFIELD.terrains.find(({ id }) => id === RESCUE.terrains?.[0])!;
const SIZE = BATTLEFIELD.sizes?.find(({ id }) => id === RESCUE.size);
const BAND = 8;
const NOBODY_ABOUT = { occupied: () => false, stopsAt: () => false };

describe("the infirmary in hell", () => {
  it.each([["free ground", battlefieldOf(LOOTING_HELL)], ["hexes", hexBattlefieldOf(LOOTING_HELL)]])("has whoever is to be brought home in one of its beds, where the band gets to them, on %s", (_ground, { generator, gridOf }) => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const random = new SeededRandom(seed);
      const board = generator.generate(inSize(FIELD, SIZE), BATTLEFIELD.props, random);
      const space = gridOf(board);
      const entrance = GUARDED_GROUND.entrance(board, space, BAND);
      const watches = GUARDED_GROUND.watches(board, space, entrance, guardCount(RESCUE.guards), random);
      const prize = GUARDED_GROUND.prize(OBJECTIVE, { board, space, entrance, watches }, random);
      expect(prize?.on?.propId, `seed ${seed}`).toBe(OBJECTIVE.restsOn);
      const bed = board.obstacles.find(({ footprint }) => footprint.at.x === prize!.on!.at.x && footprint.at.z === prize!.on!.at.z);
      expect(distanceTo(bed!.footprint, prize!.at)).toBeLessThan(1);
      const reached = space.reachable(entrance[0]!, Infinity, NOBODY_ABOUT);
      expect(reached.some(({ to }) => space.sameCell(to, prize!.at)), `seed ${seed}`).toBe(true);
    }
  });

  it("has beds that say where one lies in them, and a patient who fits in", () => {
    const [bed, patient] = [OBJECTIVE.restsOn, OBJECTIVE.propId].map((prop) => BATTLEFIELD.props.find(({ id }) => id === prop)!);
    expect(bed!.rest!.height).toBeLessThan(bed!.size.height);
    expect(Math.abs(bed!.rest!.front) + patient!.size.depth / 2).toBeLessThan(bed!.size.depth / 2);
    expect(patient!.size.width).toBeLessThan(bed!.size.width / 2);
  });
});
