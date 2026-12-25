import { Mesh, NullEngine, Scene, StandardMaterial, VertexBuffer } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { QuarterTurns, SceneryPiece } from "../../../../../src/domain/battle/board";
import type { LiquidKind, PropLiquid } from "../../../../../src/domain/model/battlefield";
import { slabLattice } from "../../../../../src/presentation/battle/babylon/groundCover";
import { boardLiquids, streamsOver } from "../../../../../src/presentation/battle/babylon/liquid/boardLiquids";
import { WET_BANK } from "../../../../../src/presentation/battle/babylon/liquid/liquidBody";
import { LiquidMaterials } from "../../../../../src/presentation/battle/babylon/liquid/liquidMaterials";
import type { LiquidSheet } from "../../../../../src/presentation/battle/babylon/liquid/liquidSheet";
import { LIE, RUN } from "../../../../../src/presentation/battle/babylon/liquid/liquidSheet";
import { LiquidView } from "../../../../../src/presentation/battle/babylon/liquid/liquidView";
import { HexSpace } from "../../../../../src/rules/battle/hexSpace";
import { boardOf, propOf } from "../../../support/battleFixtures";

const BOARD = boardOf();
const GROUND = slabLattice(new HexSpace(BOARD), () => false);

const holding = (id: string, ...liquids: PropLiquid[]) => propOf(id, { width: 4, depth: 3.4, height: 1 }, { liquids });
const RIVER = holding("river", { kind: "blood", form: "stream", width: 4, depth: 2.6, height: 0 });
const SPRING = holding("spring", { kind: "blood", form: "spring", width: 4, depth: 1.5, height: 0 });
const POND = holding("pond", { kind: "water", form: "pool", width: 2, depth: 2, height: 0 });
const FOUNTAIN = holding("fountain", { kind: "blood", form: "bowl", width: 2, depth: 2, height: 0.8 }, { kind: "blood", form: "bowl", width: 1, depth: 1, height: 1.6 });
const TROUGH = holding("trough", { kind: "water", form: "trough", width: 2, depth: 0.6, height: 0.5, boils: true });
const PROPS = [RIVER, SPRING, POND, FOUNTAIN, TROUGH, propOf("rock", { width: 1 })];
const at = (propId: string, x: number, z: number, turn: QuarterTurns = 0): SceneryPiece => ({ propId, at: { x, z }, turn });

let engine: NullEngine;
let scene: Scene;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
});

afterEach(() => engine.dispose());

const liquidsOf = (...pieces: SceneryPiece[]) => boardLiquids(pieces, PROPS, GROUND);

/** The corners of a sheet, as the graphics card gets them. */
function cornersOf(sheet: LiquidSheet | undefined) {
  const mesh = new Mesh("sheet", scene);
  sheet?.applyTo(mesh);
  const read = (kind: string, size: number) => {
    const values = [...(mesh.getVerticesData(kind) ?? [])];
    return Array.from({ length: values.length / size }, (_, corner) => values.slice(corner * size, (corner + 1) * size));
  };
  const [places, lies, runs] = [read(VertexBuffer.PositionKind, 3), read(LIE, 4), read(RUN, 3)];
  return places.map(([x, y, z], index) => ({ x: x!, y: y!, z: z!, shore: lies[index]![0]!, boils: runs[index]![2]! }));
}

describe("the liquids of a board", () => {
  it("are one surface for each kind, whatever holds it, and none for scenery that holds none", () => {
    expect([...liquidsOf(at("rock", 5, 5)).keys()]).toEqual([]);
    expect([...liquidsOf(at("river", 10, 10), at("fountain", 4, 4), at("pond", 15, 4)).keys()].sort()).toEqual(["blood", "water"]);
  });

  it("lie flat on the ground, only where they and their wet banks reach", () => {
    const corners = cornersOf(liquidsOf(at("pond", 10, 10)).get("water"));
    expect(new Set(corners.map(({ y }) => y)).size).toBe(1);
    expect(corners[0]!.y).toBeGreaterThan(0);
    expect(corners[0]!.y).toBeLessThan(0.05);
    // No corner is farther than a triangle past the bank.
    expect(Math.max(...corners.map(({ x, z }) => Math.hypot(x - 10, z - 10)))).toBeLessThan(1 + WET_BANK + 1);
    expect(corners.some(({ shore }) => shore > 0) && corners.some(({ shore }) => shore < 0)).toBe(true);
  });

  it("say which cells they cover, and that a stream is shallow where nothing stands in it", () => {
    const { wetted } = liquidsOf(at("river", 6, 10)).get("blood")!;
    const depthAt = (x: number, z: number) => [...wetted].find(([cell]) => Math.hypot(cell.at.x - x, cell.at.z - z) < 0.6)?.[1];
    expect(depthAt(6, 10)).toBeGreaterThan(0.4);
    expect(depthAt(16, 10)).toBeLessThan(0.2);
    expect(depthAt(6, 16)).toBeUndefined();
  });

  it("fall over the edge of the ground where a stream runs off it, and nowhere else", () => {
    const falling = cornersOf(liquidsOf(at("river", 10, 10)).get("blood")).filter(({ y }) => y < -0.1);
    expect(falling.length).toBeGreaterThan(0);
    expect(falling.every(({ x }) => x < 1 || x > BOARD.width - 1)).toBe(true);
    expect(cornersOf(liquidsOf(at("pond", 10, 10)).get("water")).some(({ y }) => y < 0)).toBe(false);
  });

  it("run from the spring in their line, dry behind it, and wet the ground there and nowhere else", () => {
    const [spring, river] = [at("spring", 4, 10, 2), at("river", 10, 10)];
    const wet = cornersOf(liquidsOf(spring, river).get("blood")).filter(({ shore }) => shore > 0);
    expect(Math.min(...wet.map(({ x }) => x))).toBeGreaterThan(2);
    expect(Math.max(...wet.map(({ x }) => x))).toBeGreaterThan(BOARD.width);
    const over = streamsOver([spring, river, at("pond", 4, 4)], PROPS);
    expect([over({ x: 16, z: 10 }), over({ x: 1, z: 10 }), over({ x: 4, z: 4 })]).toEqual([true, false, false]);
  });

  it("fill a vessel to its rim, each basin of a fountain at its own height, with no shore in sight", () => {
    const basins = cornersOf(liquidsOf(at("fountain", 10, 10)).get("blood"));
    expect(new Set(basins.map(({ y }) => y.toFixed(2)))).toEqual(new Set(["0.80", "1.60"]));
    expect(Math.max(...basins.map(({ x, z }) => Math.hypot(x - 10, z - 10)))).toBeCloseTo(1);
    expect(basins.every(({ shore }) => shore > 0)).toBe(true);
    const across = (axis: "x" | "z", turn: QuarterTurns) => {
      const places = cornersOf(liquidsOf(at("trough", 10, 10, turn)).get("water")).map((corner) => corner[axis]);
      return Math.max(...places) - Math.min(...places);
    };
    expect([across("x", 0), across("z", 0)]).toEqual([expect.closeTo(2), expect.closeTo(0.6)]);
    expect([across("x", 1), across("z", 1)]).toEqual([expect.closeTo(0.6), expect.closeTo(2)]);
  });

  it("boil only where the content says so", () => {
    expect(cornersOf(liquidsOf(at("trough", 10, 10)).get("water")).every(({ boils }) => boils === 1)).toBe(true);
    expect(cornersOf(liquidsOf(at("river", 10, 10)).get("blood")).every(({ boils }) => boils === 0)).toBe(true);
  });
});

describe("a view of liquids", () => {
  it("draws each kind in the material given for it, in place of those before", () => {
    const made = new Map<LiquidKind, StandardMaterial>();
    const view = new LiquidView(scene, (kind) => {
      made.set(kind, new StandardMaterial(kind, scene));
      return made.get(kind)!;
    });
    view.show(liquidsOf(at("river", 10, 10), at("pond", 4, 4)));
    expect(view.drawn.map(({ material }) => material)).toEqual([made.get("blood"), made.get("water")]);
    view.show(liquidsOf(at("pond", 4, 4)));
    expect(scene.meshes).toEqual([...view.drawn]);
    expect(view.drawn).toHaveLength(1);
    view.dispose();
    expect(scene.meshes).toHaveLength(0);
  });
});

describe("the liquids' materials in ordinary 3D", () => {
  it("are one for each kind, see-through, and move on with the clock, however long a frame took", () => {
    const materials = new LiquidMaterials(scene);
    expect(materials.of("blood")).toBe(materials.of("blood"));
    expect(materials.of("water")).not.toBe(materials.of("blood"));
    expect(materials.of("blood").needAlphaBlending()).toBe(true);
    const time = () => materials["shared"]!.time;
    engine.getDeltaTime = () => 16;
    scene.onBeforeRenderObservable.notifyObservers(scene);
    expect(time()).toBeCloseTo(0.016);
    engine.getDeltaTime = () => 60_000;
    scene.onBeforeRenderObservable.notifyObservers(scene);
    expect(time()).toBeLessThan(0.2);
  });
});
