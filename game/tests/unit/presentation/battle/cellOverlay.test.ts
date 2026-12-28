import { NullEngine, Scene } from "@babylonjs/core";
import type { Mesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NOTHING_LIT } from "../../../../src/application/battle/tactics/tacticalHighlights";
import type { Point } from "../../../../src/domain/battle/point";
import { heightOf } from "../../../../src/domain/battle/point";
import { CellOverlay } from "../../../../src/presentation/battle/babylon/cellOverlay";
import { GROUND_IN_VIEW, StoreysInView } from "../../../../src/presentation/battle/storeysInView";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf } from "../../support/battleFixtures";
import { housed, TALL_HOUSE } from "../../support/houses";

const HEX_SIDES = 6;
const space = new HexSpace(boardOf());
const middle = space.cellAt({ x: 10, z: 10 }) as Point;
const round = space.neighbours(middle);

let engine: NullEngine;
let scene: Scene;
let overlay: CellOverlay;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  overlay = new CellOverlay(scene);
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
});

const meshNamed = (name: string) => scene.getMeshByName(name) as Mesh;
const drawn = (name: string) => meshNamed(name).thinInstanceCount;

describe("the ground that guards watch, in 3D", () => {
  it("is tinted whole, inside one line round all of it", () => {
    overlay.draw(space, { ...NOTHING_LIT, watched: { seen: [middle], heard: [] } }, GROUND_IN_VIEW);
    expect([drawn("watched ground"), drawn("watched line")]).toEqual([1, HEX_SIDES]);
    overlay.draw(space, { ...NOTHING_LIT, watched: { seen: [middle, ...round.slice(1)], heard: round.slice(0, 1) } }, GROUND_IN_VIEW);
    expect([drawn("watched ground"), drawn("watched line")]).toEqual([1 + HEX_SIDES, 3 * HEX_SIDES]);
    overlay.draw(space, NOTHING_LIT, GROUND_IN_VIEW);
    expect([drawn("watched ground"), drawn("watched line")]).toEqual([0, 0]);
  });

  it("has its line along the very sides that lead out of it", () => {
    overlay.draw(space, { ...NOTHING_LIT, watched: { seen: [middle, ...round.slice(1)], heard: [] } }, GROUND_IN_VIEW);
    // The only side of the one in the middle with none beyond it is the one to the neighbour left out.
    const out = round[0] as Point;
    const line = meshNamed("watched line");
    const [x, y, z] = middleOf(line);
    const places = line.thinInstanceGetWorldMatrices().filter((matrix) => Math.hypot(matrix.m[12] - middle.x, matrix.m[14] - middle.z) < 0.01);
    expect(places).toHaveLength(1);
    const { m } = places[0]!;
    const at = { x: x * m[0] + y * m[4] + z * m[8] + m[12], z: x * m[2] + y * m[6] + z * m[10] + m[14] };
    expect(Math.hypot(at.x - (middle.x + out.x) / 2, at.z - (middle.z + out.z) / 2)).toBeLessThan(0.1);
  });

  it("lies there on another board as on the first", () => {
    const watched = { seen: [middle], heard: [] };
    overlay.draw(space, { ...NOTHING_LIT, watched }, GROUND_IN_VIEW);
    overlay.draw(new HexSpace(boardOf()), { ...NOTHING_LIT, watched }, GROUND_IN_VIEW);
    expect(drawn("watched ground")).toBe(1);
  });

  it("is shown on the floor of a house that is in view, at its height, and on no other", () => {
    const { board, at } = housed({}, TALL_HOUSE);
    const inside = new HexSpace(board);
    const [low, high] = [at(0.5, 0), at(0.5, 0, 1)];
    const watched = { seen: [low, high], heard: [] };
    for (const [level, cell] of [[0, low], [1, high]] as const) {
      overlay.draw(inside, { ...NOTHING_LIT, watched }, new StoreysInView(board, level));
      expect([drawn("watched ground"), drawn("watched line")]).toEqual([1, HEX_SIDES]);
      expect(meshNamed("watched ground").thinInstanceGetWorldMatrices()[0]!.m[13]).toBeCloseTo(heightOf(cell), 1);
    }
  });
});

describe("the cells a battle lights, in 3D", () => {
  const colours = (name: string) => Array.from({ length: drawn(name) }, (_, place) => [...(meshNamed(name)["_userThinInstanceBuffersStorage"].data["instanceColor"] as Float32Array)].slice(place * 4, place * 4 + 3));

  it("are filled once each, a cell of several kinds in the colour of the one on top", () => {
    const next = round[0] as Point;
    overlay.draw(space, { ...NOTHING_LIT, open: [middle, next], walks: [middle] }, GROUND_IN_VIEW);
    const [walk, open] = colours("lit cell");
    expect(drawn("lit cell")).toBe(2);
    expect(walk).not.toEqual(open);
    overlay.draw(space, { ...NOTHING_LIT, walks: [middle, next] }, GROUND_IN_VIEW);
    expect(colours("lit cell")).toEqual([walk, walk]);
  });

  it("have a bright rim only where the player points", () => {
    overlay.draw(space, { ...NOTHING_LIT, walks: [middle, ...round] }, GROUND_IN_VIEW);
    expect(drawn("pointed cell")).toBe(0);
    overlay.draw(space, { ...NOTHING_LIT, walks: [middle, ...round], pointed: { at: middle, does: "walk" } }, GROUND_IN_VIEW);
    expect([drawn("lit cell"), drawn("pointed cell")]).toEqual([1 + HEX_SIDES, 1]);
  });
});

/** The middle of what a mesh really draws: the corners its triangles name. */
function middleOf(mesh: Mesh): readonly [number, number, number] {
  const positions = mesh.getVerticesData("position") as ArrayLike<number>;
  const corners = [...new Set(mesh.getIndices() as ArrayLike<number> as number[])];
  const mean = (axis: number) => corners.reduce((sum, corner) => sum + (positions[corner * 3 + axis] as number), 0) / corners.length;
  return [mean(0), mean(1), mean(2)];
}
