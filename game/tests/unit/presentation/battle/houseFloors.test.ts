import { Mesh, NullEngine, Scene, StandardMaterial, VertexBuffer } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { covers } from "../../../../src/domain/battle/footprint";
import type { Footprint } from "../../../../src/domain/battle/footprint";
import type { Point } from "../../../../src/domain/battle/point";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { cutAlong } from "../../../../src/presentation/battle/babylon/houseFloors";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import { housesOn } from "../../../../src/presentation/battle/standingHouses";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { HOUSE_PROPS, housed, TALL_HOUSE, TALL_HOUSE_PROPS } from "../../support/houses";

const areaOf = (corners: readonly Point[]) => Math.abs(corners.reduce((sum, { x, z }, index) => sum + x * corners[(index + 1) % corners.length]!.z - corners[(index + 1) % corners.length]!.x * z, 0)) / 2;
const patchAt = ({ x, z }: Point): readonly Point[] => [0, 1, 2, 3, 4, 5].map((corner) => ({ x: x + Math.sin((corner * Math.PI) / 3), z: z + Math.cos((corner * Math.PI) / 3) }));

describe("a patch of ground cut along a floor", () => {
  const floor: Footprint = { at: { x: 5, z: 5 }, turn: 30, width: 6, depth: 4 };

  it("is all of it, in pieces that lie on one side of the floor's edges", () => {
    for (const at of [{ x: 7, z: 6 }, { x: 5, z: 7.2 }, { x: 8, z: 4 }]) {
      const patch = patchAt(at);
      const { on, beside } = cutAlong(floor, patch);
      expect(areaOf(on)).toBeGreaterThan(0);
      expect(beside.length).toBeGreaterThan(0);
      expect(areaOf(on) + beside.reduce((sum, piece) => sum + areaOf(piece), 0)).toBeCloseTo(areaOf(patch));
      const middleOf = (piece: readonly Point[]) => ({ x: piece.reduce((sum, { x }) => sum + x, 0) / piece.length, z: piece.reduce((sum, { z }) => sum + z, 0) / piece.length });
      expect(covers(floor, middleOf(on))).toBe(true);
      expect(beside.some((piece) => covers(floor, middleOf(piece)))).toBe(false);
    }
  });

  it("is left whole where no edge crosses it", () => {
    expect(cutAlong(floor, patchAt(floor.at))).toEqual({ on: patchAt(floor.at), beside: [] });
    const away = cutAlong(floor, patchAt({ x: 15, z: 15 }));
    expect(away.on).toEqual([]);
    expect(away.beside.reduce((sum, piece) => sum + areaOf(piece), 0)).toBeCloseTo(areaOf(patchAt(floor.at)));
  });
});

describe("the ground under a house", () => {
  let engine: NullEngine;

  beforeEach(() => {
    engine = new NullEngine();
  });

  afterEach(() => engine.dispose());

  /** The triangles of the ground drawn in one material, or in all, each by its corners. */
  function trianglesIn(props: typeof HOUSE_PROPS, material?: string, { board } = housed()): readonly (readonly Point[])[] {
    const scene = new Scene(engine);
    const boards = new StandardMaterial("boards", scene);
    const look = Object.assign(new FlatSurfaces(scene), { ground: (kind: string) => (kind === "planks" ? boards : null) });
    slabGround((board) => new HexSpace(board))(scene, look).show(board, props);
    return scene.meshes.filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.name.startsWith("cells") && (!material || mesh.material?.name === material)).flatMap((mesh) => {
      const spots = mesh.getVerticesData(VertexBuffer.PositionKind)!;
      const corners = [...mesh.getIndices()!].map((corner) => ({ x: spots[corner * 3]!, z: spots[corner * 3 + 2]! }));
      return Array.from({ length: corners.length / 3 }, (_, index) => corners.slice(index * 3, index * 3 + 3));
    });
  }
  const total = (triangles: readonly (readonly Point[])[]) => triangles.reduce((sum, corners) => sum + areaOf(corners), 0);

  it("is boards, as far as its walls and no farther, with no gap round them", () => {
    const { floor } = housesOn(housed().board, HOUSE_PROPS)[0]!;
    const boards = trianglesIn(HOUSE_PROPS, "boards");
    expect(total(boards)).toBeCloseTo(floor.width * floor.depth, 1);
    expect(total(trianglesIn(HOUSE_PROPS))).toBeCloseTo(total(trianglesIn([])), 1);
    expect(trianglesIn([], "boards")).toHaveLength(0);
  });

  it("is left as it is where the house has a floor of its own", () => {
    const { floor } = housesOn(housed().board, HOUSE_PROPS)[0]!;
    const [right, front] = [floor.width / 2, floor.depth / 2];
    const outline = [{ right, front }, { right: -right, front }, { right: 0, front: -front }];
    const props = HOUSE_PROPS.map((prop) => (prop.house ? { ...prop, house: { ...prop.house, outline } } : prop));
    expect(trianglesIn(props, "boards")).toHaveLength(0);
    expect(total(trianglesIn(props))).toBeCloseTo(total(trianglesIn([])), 1);
  });

  it("has a hole where stairs lead down into a cellar, and none where they lead up", () => {
    const tall = housed({}, TALL_HOUSE);
    const [up, down] = tall.board.stairs as [Footprint, Footprint];
    const boards = trianglesIn(TALL_HOUSE_PROPS, "boards", tall);
    const { floor } = housesOn(tall.board, TALL_HOUSE_PROPS)[0]!;
    expect(total(boards)).toBeCloseTo(floor.width * floor.depth - down.width * down.depth, 1);
    const middles = boards.map((corners) => ({ x: corners.reduce((sum, { x }) => sum + x, 0) / 3, z: corners.reduce((sum, { z }) => sum + z, 0) / 3 }));
    expect(middles.some((middle) => covers(down, middle))).toBe(false);
    expect(middles.some((middle) => covers(up, middle))).toBe(true);
  });
});
