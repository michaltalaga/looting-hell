import { Mesh, NullEngine, Scene, StandardMaterial, VertexBuffer } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BoardPicture } from "../../../../src/application/view/battle/boardPicture";
import { hexesOver } from "../../../../src/composition/battlefieldProviders";
import type { PropDefinition } from "../../../../src/domain/model/battlefield";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { SLAB_DEPTH, slabLattice } from "../../../../src/presentation/battle/babylon/groundCover";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import type { SurfaceLook } from "../../../../src/presentation/battle/babylon/surfaceLook";
import { HEX_SIZE } from "../../../../src/rules/battle/hexLattice";
import { shownBoard } from "../../support/battleShown";

const ROCK: PropDefinition = { id: "rock", name: "Rock", kind: "rock", size: { width: 4, depth: 3.4, height: 0.5 }, cover: "none", blocksMovement: true, glow: null, shape: "rock" };
const ROAD = { kind: "road", area: { x0: 7, z0: 0, x1: 13, z1: 20 } };
/** A cliff's lower edge is torn: it may end this far above or below the slab's depth, in metres. */
const TORN = 0.5;

let engine: NullEngine;
let scene: Scene;
let look: SurfaceLook;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  const paving = new StandardMaterial("paving", scene);
  look = Object.assign(new FlatSurfaces(scene), { ground: (kind: string) => (kind === "road" ? paving : null) });
});

afterEach(() => engine.dispose());

const ground = () => slabGround(hexesOver)(scene, look);
const cellsOf = (board: BoardPicture) => slabLattice(hexesOver(board), () => false).cells;
const tops = () => scene.meshes.filter((mesh) => mesh.name.startsWith("cells"));
const points = (mesh: Mesh, axis: number) => [...(mesh.getVerticesData(VertexBuffer.PositionKind) ?? [])].filter((_, index) => index % 3 === axis);

describe("a board cut out as a slab", () => {
  it("covers every cell and those just past the grid, and nothing beyond them", () => {
    const board = shownBoard({ surfaces: [ROAD] });
    ground().show(board, []);
    // A hexagon is four triangles.
    expect(tops().reduce((sum, mesh) => sum + mesh.getTotalIndices() / 3, 0)).toBe(cellsOf(board).length * 4);
    expect(Math.max(...tops().flatMap((mesh) => points(mesh as Mesh, 0)))).toBeLessThan(board.width * 1.3);
    expect(tops().every((mesh) => points(mesh as Mesh, 1).every((height) => height === 0))).toBe(true);
  });

  it("draws the road's cells in the look's paving, and the rest plain where the look has nothing for it", () => {
    ground().show(shownBoard({ surfaces: [ROAD] }), []);
    const paved = tops().filter((mesh) => mesh.material?.name === "paving");
    expect(paved).toHaveLength(1);
    const across = points(paved[0] as Mesh, 0);
    expect(Math.min(...across)).toBeGreaterThan(ROAD.area.x0 - 1);
    expect(Math.max(...across)).toBeLessThan(ROAD.area.x1 + 1);
    expect(tops().length).toBeGreaterThan(1);
  });

  it("is seen from the side down to its depth, getting darker, its top joined to the ground", () => {
    ground().show(shownBoard(), []);
    const cliff = scene.getMeshByName("cliff") as Mesh;
    const heights = points(cliff, 1);
    expect(Math.max(...heights)).toBeCloseTo(0);
    expect(Math.min(...heights)).toBeLessThan(-SLAB_DEPTH + TORN);
    expect(Math.min(...heights)).toBeGreaterThan(-SLAB_DEPTH - TORN);
    const reds = [...(cliff.getVerticesData(VertexBuffer.ColorKind) ?? [])].filter((_, index) => index % 4 === 0);
    const redAt = (from: number, to: number) => reds.filter((_, index) => (heights[index] as number) <= from && (heights[index] as number) > to);
    const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(mean(redAt(-SLAB_DEPTH * 0.8, -SLAB_DEPTH * 2))).toBeLessThan(mean(redAt(-SLAB_DEPTH * 0.2, -SLAB_DEPTH * 0.5)));
  });

  it("holds the water of the board's river, in the look's material for it, until the next board's", () => {
    const river: PropDefinition = { ...ROCK, id: "river", liquids: [{ kind: "blood", form: "stream", width: 4, depth: 2.6, height: 0 }] };
    const slab = ground();
    slab.show(shownBoard({ pieces: [{ propId: "river", at: { x: 10, z: 10 }, turn: 0 }] }), [river]);
    const water = scene.meshes.filter((mesh) => mesh.name === "liquid blood");
    expect(water.map((mesh) => mesh.material)).toEqual([look.liquid("blood")]);
    slab.show(shownBoard(), [river]);
    expect(scene.getMeshByName("liquid blood")).toBeNull();
  });

  it("has no holes under a river where it runs off the edge, however ragged the edge is beside it", () => {
    const river: PropDefinition = { ...ROCK, id: "river", liquids: [{ kind: "blood", form: "stream", width: 4, depth: 2.6, height: 0 }] };
    const slab = ground();
    const farthest = (z: number) => {
      slab.show(shownBoard({ pieces: [{ propId: "river", at: { x: 10, z }, turn: 0 }] }), [river]);
      const corners = tops().flatMap((mesh) => points(mesh as Mesh, 0).map((x, index) => ({ x, z: points(mesh as Mesh, 2)[index] as number })));
      return Math.max(...corners.filter((corner) => Math.abs(corner.z - z) < 1).map(({ x }) => x));
    };
    const ends = [6, 8, 10, 12, 14].map(farthest);
    // Rows of hexes are half a cell out of step, so the edge is even to less than a cell.
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThan(HEX_SIZE);
  });

  it("gives way to the next board's, and goes when it is taken away", () => {
    const before = scene.meshes.length;
    const slab = ground();
    slab.show(shownBoard({ surfaces: [ROAD] }), []);
    slab.show(shownBoard({ soil: "ice" }), []);
    expect(scene.meshes.filter((mesh) => mesh.name === "cliff")).toHaveLength(1);
    slab.dispose();
    expect(scene.meshes).toHaveLength(before);
  });
});
