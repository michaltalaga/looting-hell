import { describe, expect, it } from "vitest";
import { composeBattlefield } from "../../../src/composition/composeBattlefield";
import type { EmptyBattlefield } from "../../../src/composition/composeBattlefield";
import type { TerrainType } from "../../../src/domain/model/battlefield";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { propOf, terrainOf } from "../support/battleFixtures";

const PROPS = [propOf("hut", { width: 5, depth: 5, height: 4 }), propOf("crate")];
const FIELD = terrainOf({ props: [{ prop: "hut", count: { min: 2, max: 3 }, place: "scatter" }, { prop: "crate", count: { min: 4, max: 6 }, place: "scatter" }] });

const made = (number: number, terrain: TerrainType = FIELD) => composeBattlefield(terrain, PROPS, new SeededRandom(number));
const boardAt = (number: number) => (made(number) as EmptyBattlefield).state.board;

describe("a battlefield made to be looked at", () => {
  it("is the same one from the same dice, and another from others", () => {
    expect(boardAt(1)).toEqual(boardAt(1));
    expect(boardAt(1)).not.toEqual(boardAt(2));
  });

  it("holds what its kind asks for, with nobody on it, and no cell to stand on under a hut", () => {
    const { state, space } = made(1) as EmptyBattlefield;
    expect(state.fighters).toEqual([]);
    expect(state.board.pieces.filter((piece) => piece.propId === "crate").length).toBeGreaterThanOrEqual(4);
    const huts = state.board.pieces.filter((piece) => piece.propId === "hut");
    expect(huts.length).toBeGreaterThanOrEqual(2);
    for (const { at } of huts) expect(space.cells.some((cell) => space.sameCell(cell, at))).toBe(false);
  });

  it("isn't made of a kind with something wrong: a prop there is none of, or more at least than at most", () => {
    for (const rule of [{ prop: "castle", count: { min: 1, max: 1 } }, { prop: "crate", count: { min: 3, max: 2 } }]) {
      expect(made(1, terrainOf({ props: [{ ...rule, place: "scatter" }] }))).toHaveProperty("problems");
    }
  });
});
