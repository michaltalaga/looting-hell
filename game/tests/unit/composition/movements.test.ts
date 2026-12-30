import { describe, expect, it } from "vitest";
import { TILES_FOR } from "../../../src/composition/battleGrounds";
import { movementOn, movementsOn } from "../../../src/composition/movements";
import { THEME, TRIAL_TERRAINS } from "../../../src/composition/theme";
import type { TerrainType } from "../../../src/domain/model/battlefield";
import { boardOf, terrainOf } from "../support/battleFixtures";

const on = (...terrains: readonly TerrainType[]) => ({ props: THEME.battlefield!.props, terrains });
const place = (id: string) => TRIAL_TERRAINS.find((terrain) => terrain.id === id)!;
const idsOn = (...terrains: readonly TerrainType[]) => movementsOn(on(...terrains)).map(({ id }) => id);

describe("how fighters move in a battle", () => {
  it("is free unless hexes are asked for", () => {
    expect([null, "hexes", "flying"].map((asked) => movementOn(on(place("open-country")), asked))).toEqual(["free", "hexes", "free"]);
    expect(idsOn(place("open-country"))).toEqual(["free", "hexes"]);
  });

  it("is free alone where houses fit no hexes or anything is fixed, whatever is asked for", () => {
    const fixed = terrainOf({ fixed: { waysLead: 20, landmarks: [], patches: [], watches: [[]] } });
    for (const terrain of [place("crooked-hamlet"), fixed]) {
      expect(idsOn(terrain)).toEqual(["free"]);
      expect(idsOn(place("open-country"), terrain)).toEqual(["free"]);
      expect(movementOn(on(terrain), "hexes")).toBe("free");
    }
  });

  it("has the ground drawn in far smaller pieces where no cells are to be noticed", () => {
    const board = boardOf();
    expect(TILES_FOR.free(board).cells.length).toBeGreaterThan(TILES_FOR.hexes(board).cells.length * 5);
  });
});
