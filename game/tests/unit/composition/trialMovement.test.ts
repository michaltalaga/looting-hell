import { describe, expect, it } from "vitest";
import { movementFrom, movementsAt, TILES_FOR } from "../../../src/composition/trialMovement";
import { boardOf } from "../support/battleFixtures";

const idsAt = (place: string) => movementsAt(place).map(({ id }) => id);

describe("how fighters move in a trial battle", () => {
  it("is from hex to hex unless the address asks for free movement", () => {
    expect(["", "?move=free", "?move=flying"].map((search) => movementFrom(search, "open-country"))).toEqual(["hexes", "free", "hexes"]);
    expect(idsAt("open-country")).toEqual(["hexes", "free"]);
  });

  it("is free alone where houses fit no hexes, whatever the address asks for", () => {
    expect(idsAt("crooked-hamlet")).toEqual(["free"]);
    expect(["", "?move=hexes"].map((search) => movementFrom(search, "crooked-hamlet"))).toEqual(["free", "free"]);
  });

  it("has the ground drawn in far smaller pieces where no cells are to be noticed", () => {
    const board = boardOf();
    expect(TILES_FOR.free(board).cells.length).toBeGreaterThan(TILES_FOR.hexes(board).cells.length * 5);
  });
});
