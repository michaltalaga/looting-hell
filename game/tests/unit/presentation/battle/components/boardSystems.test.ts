import { describe, expect, it } from "vitest";
import { BoardSystems } from "../../../../../src/presentation/battle/components/boardSystems";
import { BLOOD } from "../../../../../src/presentation/battle/fighterFigure";
import { glowingPieces } from "../../../../../src/presentation/battle/stage/scenery/glowingPieces";
import { propOf } from "../../../support/battleFixtures";
import { fieldOf, shownBoard, shownFighter } from "../../../support/battleShown";

const BONFIRE = propOf("bonfire", { width: 1, depth: 1, height: 1 }, { glow: "#ff8a24", fires: [{ right: 0, front: 0, height: 0.2, width: 0.8 }] });
const LAMP = propOf("lamp", { height: 2 }, { glow: "#ffcc66", fires: [{ right: 0, front: 0, height: 2, width: 0.15 }] });
const PROPS = [BONFIRE, LAMP];
const boardWith = (propId: string) => shownBoard({ pieces: [{ propId, at: { x: 5, z: 5 }, turn: 0 }] });
const AROUND = { blood: [], aim: { x: 5, z: 5 }, shows: () => true };
const NEAR = shownFighter("near", "south", { at: { x: 6, z: 5 } });

describe("what goes on between those on a board", () => {
  it("is light on whoever is near a lamp, and smoke over fires but not over lamps", () => {
    const seen = (propId: string) => {
      const [systems, board] = [new BoardSystems(), boardWith(propId)];
      systems.kindle(board, glowingPieces(board, PROPS));
      systems.follow({ field: fieldOf([NEAR], { board }) }, AROUND, 0.1);
      return { lit: systems.lit.length, smokes: systems.smoke.length > 0 };
    };
    expect(seen("bonfire")).toEqual({ lit: 1, smokes: true });
    expect(seen("lamp")).toEqual({ lit: 1, smokes: false });
  });

  it("is none of the lamps of a board that has gone, nor on anybody out of view", () => {
    const [systems, board] = [new BoardSystems(), boardWith("bonfire")];
    systems.kindle(board, glowingPieces(board, PROPS));
    systems.follow({ field: fieldOf([NEAR], { board }) }, { ...AROUND, shows: () => false }, 0.1);
    expect(systems.lit).toEqual([]);
    systems.follow({ field: fieldOf([NEAR], { board: shownBoard() }) }, AROUND, 0.1);
    expect([systems.lit, systems.smoke]).toEqual([[], []]);
  });

  it("is prints from blood, but not from what is dry, and none is left on another board", () => {
    const board = shownBoard();
    const walked = (wet: boolean) => {
      const systems = new BoardSystems();
      const blood = [{ x: 4, y: 0, z: 5, width: 0.4, length: 0.6, turn: 0, of: { ...BLOOD, wet } }];
      for (let x = 3; x < 8; x += 0.1) systems.follow({ field: fieldOf([shownFighter("near", "south", { at: { x, z: 5 } })], { board }) }, { ...AROUND, blood }, 0.1);
      return systems;
    };
    expect(walked(false).prints).toEqual([]);
    const systems = walked(true);
    expect(systems.prints).not.toEqual([]);
    systems.follow({ field: fieldOf([NEAR], { board: shownBoard() }) }, AROUND, 0.1);
    expect(systems.prints).toEqual([]);
  });
});
