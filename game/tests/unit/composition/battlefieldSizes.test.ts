import { describe, expect, it } from "vitest";
import type { Board } from "../../../src/domain/battle/board";
import type { Point } from "../../../src/domain/battle/point";
import type { FieldSize, TerrainType } from "../../../src/domain/model/battlefield";
import { battlefieldOf, hexBattlefieldOf, inSize } from "../../../src/composition/battlefieldProviders";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { roomForHexes } from "../../../src/rules/battle/hexLattice";
import { BATTLEFIELD } from "../../../src/themes/lootingHell/battlefield";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { terrainOf } from "../support/battleFixtures";

const SIZES = BATTLEFIELD.sizes ?? [];
const SEEDS = [1, 2];
/** More steps than any walk on these boards takes. */
const ANY_STEPS = 500;
/** The kinds missions are fought on: enough of them for one with fewer pieces than usual not to matter. */
const MISSIONS_FIELDS = BATTLEFIELD.terrains.filter(({ id }) => LOOTING_HELL.missions.some(({ terrains }) => terrains?.includes(id)));
const NOBODY_ABOUT = { occupied: () => false, stopsAt: () => false };
const WIDE: FieldSize = { id: "wide", name: "Wide", across: 40, along: 12 };

const FREE = battlefieldOf(LOOTING_HELL);
const HEXES = hexBattlefieldOf(LOOTING_HELL);
const boardIn = (terrain: TerrainType, size: FieldSize | undefined, seed: number, { generator } = FREE): Board => generator.generate(inSize(terrain, size), BATTLEFIELD.props, new SeededRandom(seed));
/** How much of the ground pieces take up, as a share. */
const filled = (boards: readonly Board[]) => {
  const areas = boards.flatMap(({ obstacles }) => obstacles.map(({ footprint }) => footprint.width * footprint.depth));
  return areas.reduce((sum, area) => sum + area, 0) / boards.reduce((sum, { width, depth }) => sum + width * depth, 0);
};
/** How many a terrain asks for at most of each of its props, in this size. */
const mostIn = (size: FieldSize | undefined, ...rules: readonly (readonly [place: string, most: number])[]) => inSize(terrainOf({ props: rules.map(([place, max]) => ({ prop: "crate", count: { min: 0, max }, place })) }), size).props.map(({ count }) => count.max);

describe("a battlefield made in a size", () => {
  const everyField = SIZES.flatMap((size) => BATTLEFIELD.terrains.filter(({ fixed }) => !fixed).map((terrain) => [size.name, terrain.name, size, terrain] as const));

  it.each(everyField)("%s, %s is that large, and nobody is shut in anywhere on it", (_size, _terrain, size, terrain) => {
    for (const seed of SEEDS) {
      const board = boardIn(terrain, size, seed);
      const { width, depth } = roomForHexes(size);
      expect([board.width, board.depth]).toEqual([width, depth]);
      const space = FREE.gridOf(board);
      const [corner] = space.cells as [Point];
      expect(space.reachable(corner, ANY_STEPS, NOBODY_ABOUT)).toHaveLength(space.cells.length - 1);
    }
  });

  it.each(everyField)("%s, %s holds that many hexes where it is one of hexes, and can be walked all over", (_size, _terrain, size, terrain) => {
    for (const seed of SEEDS) {
      const space = HEXES.gridOf(boardIn(terrain, size, seed, HEXES));
      // Those of an upper floor and of a cellar lie right over and under them.
      expect(new Set([...space.cells, ...space.closed].map(({ x, z }) => `${x} ${z}`)).size).toBe(size.across * size.along);
      expect(space.reachable(space.cells[0] as Point, ANY_STEPS, NOBODY_ABOUT)).toHaveLength(space.cells.length - 1);
    }
  });

  it("is about as full of props as in its kind's own size", () => {
    const allIn = (size: FieldSize | undefined) => filled(MISSIONS_FIELDS.map((terrain) => boardIn(terrain, size, 1)));
    const own = allIn(undefined);
    // A little emptier the larger it is: it has less of an edge for its size, and no second altar.
    for (const size of SIZES) expect(Math.abs(allIn(size) / own - 1), size.name).toBeLessThan(0.25);
  });

  it("is its kind as it is, where no size is asked for", () => {
    for (const terrain of BATTLEFIELD.terrains) expect(inSize(terrain, undefined)).toBe(terrain);
  });

  it("is its kind as it is in any size, where things always stand at the same spots on it", () => {
    const withLandmarks = BATTLEFIELD.terrains.filter(({ fixed }) => fixed);
    expect(withLandmarks).not.toEqual([]);
    for (const terrain of withLandmarks) for (const size of SIZES) expect(inSize(terrain, size)).toBe(terrain);
  });

  it("gets more props the way each kind of them is placed: over the ground, round it, or along one side", () => {
    // Over three times as wide as its own 20 m, and a little less deep.
    const [scattered, clustered, round, inRows, inLine, atTheFarSide] = mostIn(WIDE, ["scatter", 10], ["clusters", 10], ["edges", 10], ["rows", 10], ["across", 10], ["far-side", 10]) as [number, number, number, number, number, number];
    expect(scattered).toBe(clustered);
    expect(scattered).toBeGreaterThan(10);
    expect(round).toBeGreaterThan(10);
    expect(round).toBeLessThan(scattered);
    expect(inRows).toBe(inLine);
    expect(inLine).toBeGreaterThan(scattered);
    expect(atTheFarSide).toBe(10);
  });

  it("never gets a second one of what its kind has only one of", () => {
    expect(mostIn(WIDE, ["scatter", 1])).toEqual([1]);
  });
});
