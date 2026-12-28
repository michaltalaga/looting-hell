import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ModelLibrary } from "../../../../../src/presentation/battle/babylon/modelLibrary";
import { CampModels } from "../../../../../src/presentation/camp/babylon/campModels";
import { OpenGraves } from "../../../../../src/presentation/camp/babylon/raising/openGraves";
import type { Strike } from "../../../../../src/presentation/camp/babylon/raising/strike";
import type { GraveWork } from "../../../../../src/presentation/camp/road/graveWork";
import { FILLED, OPEN, UNTOUCHED } from "../../../../../src/presentation/camp/road/graveWork";
import { spotIn } from "../../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { tinyBuilding } from "../../../admin/stage/tinyModels";
import { settle } from "../campFixtures";

const LUMPS = 12;
const FILES: Readonly<Record<string, Uint8Array>> = {
  "/pit.glb": tinyBuilding([{ way: "heap", turn: 0 }]),
  // The earth out of the hole, with a skull on it.
  "/heap.glb": tinyBuilding([{ way: "heap", turn: 0 }, { way: "set", turn: 1 }]),
  "/earth.glb": tinyBuilding(Array.from({ length: LUMPS }, (_, nth) => ({ way: "heap", turn: nth / LUMPS }))),
  "/cross.glb": tinyBuilding([{ way: "heap", turn: 0 }, { way: "stand", turn: 0.7 }]),
};
const AT = { x: -20, z: 3, turn: 0, height: 0 };
const PARTS = ["pit", "heap", "earth", "mound"] as const;
type Part = (typeof PARTS)[number];
const STEP = 0.05;

let engine: NullEngine;
let scene: Scene;
let models: CampModels;
let graves: OpenGraves;
let strikes: Strike[];
let filled: number;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  [strikes, filled] = [[], 0];
  models = new CampModels(scene, new ModelLibrary(scene, (url) => Promise.resolve(FILES[url]!)), { still: () => undefined }, () => undefined, () => 0);
  graves = new OpenGraves(models, { pit: "/pit.glb", heap: "/heap.glb", earth: "/earth.glb" }, { strike: (strike) => strikes.push(strike), stir: () => undefined, filled: () => (filled += 1) });
});
afterEach(() => {
  scene.dispose();
  engine.dispose();
});

const show = (work: GraveWork, blade: Vector3 | null = null) => {
  graves.show(4, { at: AT, mound: "/cross.glb", work });
  graves.update(blade);
};
const ready = async (work: GraveWork) => {
  show(work);
  await expect.poll(() => models.loading).toBe(false);
  await settle();
  show(work);
};
/** The room each piece of a part of the grave takes now, by its lowest and highest corners; empty once it is gone, a piece out of sight has none. */
const piecesOf = (part: Part) => {
  const node = scene.transformNodes.find(({ name }) => name === `grave 4 ${part}`);
  const corners = node?.getChildMeshes().find((mesh) => mesh.getTotalVertices() > 0)?.getVerticesData("position") ?? [];
  return Array.from({ length: corners.length / 9 }, (_, piece) => {
    const axes = [0, 1, 2].map((axis) => [0, 1, 2].map((corner) => corners[piece * 9 + corner * 3 + axis] as number));
    const [low, high] = [axes.map((axis) => Math.min(...axis)), axes.map((axis) => Math.max(...axis))] as [number[], number[]];
    return { low, high, wide: high[0]! - low[0]!, tall: high[1]! - low[1]! };
  });
};
const inSight = (part: Part) => piecesOf(part).map(({ wide }) => wide > 0);
const seen = (part: Part) => inSight(part).filter(Boolean).length;

describe("the graves that are dug and filled in before the player's eyes", () => {
  it("are open, with their earth beside them, until somebody lies there", async () => {
    await ready(OPEN);
    expect(PARTS.map(seen)).toEqual([1, 2, 0, 0]);
    expect(graves.openings()).toHaveLength(1);
    expect(filled).toBe(0);
  });

  it("begin as whole ground, and open from their foot on as the earth goes out of them onto the heap", async () => {
    await ready(UNTOUCHED);
    expect([graves.openings(), graves.outlineOf(4)]).toEqual([null, []]);
    const [lengths, heaps, lumps]: [number[], number[], number[]] = [[], [], []];
    for (let dug = 0; dug <= OPEN.dug; dug += STEP) {
      show({ dug, filled: 0 });
      const opened = graves.openings();
      if (opened?.[0]) lengths.push(Math.max(...opened[0].map(({ z }) => z)) - Math.min(...opened[0].map(({ z }) => z)));
      if (opened?.[0]) expect(Math.min(...opened[0].map(({ z }) => z))).toBeCloseTo(AT.z - 1.21, 2);
      heaps.push(piecesOf("heap")[0]!.tall);
      lumps.push(seen("earth"));
    }
    expect(lengths).toHaveLength(4);
    for (const all of [lengths, heaps]) expect(all).toEqual(all.toSorted((one, other) => one - other));
    expect([heaps[0], heaps.at(-1), lumps[0], lumps.at(-1)]).toEqual([0, 1, LUMPS, 0]);
    // Nothing changes any more, so nothing has to be cut anew.
    expect(graves.openings()).toBeNull();
  });

  it("have the earth go by the spade of whoever fills them in", async () => {
    await ready(OPEN);
    const blade = new Vector3(AT.x + 0.4, 0.9, AT.z - 0.6);
    // On the spade, before it is thrown.
    show({ ...OPEN, filled: 0.5 }, blade);
    const carried = piecesOf("earth").filter(({ wide }) => wide > 0);
    expect(carried).toHaveLength(LUMPS / OPEN.dug);
    const mesh = scene.transformNodes.find(({ name }) => name === "grave 4 earth")!.getChildMeshes().find((each) => each.getTotalVertices() > 0)!;
    for (const { low, high } of carried) {
      const middle = spotIn(Vector3.FromArray(low.map((value, axis) => (value + high[axis]!) / 2)), mesh.computeWorldMatrix(true));
      expect(Vector3.Distance(middle, blade)).toBeLessThan(0.2);
    }
  });

  it("are filled to the brim before a mound rises on them and what marks them is put up, and are left alone then", async () => {
    await ready(OPEN);
    expect(graves.mounds).toEqual([]);
    const come: string[] = [];
    for (let far = 0; far < FILLED.filled + STEP; far += STEP) {
      show({ ...OPEN, filled: Math.min(FILLED.filled, far) });
      if (graves.openings()?.length === 0) come.push("closed");
      inSight("mound").forEach((is, piece) => is && !come.includes(`mound ${piece}`) && come.push(`mound ${piece}`));
      if (seen("earth") === LUMPS && !come.includes("earth")) come.push("earth");
    }
    expect(come).toEqual(["earth", "mound 0", "closed", "mound 1"]);
    expect([PARTS.map(seen), filled, graves.has(4)]).toEqual([[0, 0, 0, 2], 1, true]);
    expect(graves.mounds).toEqual(["grave 4 mound"]);
    expect(strikes.filter(({ way }) => way === "heap").length).toBeGreaterThanOrEqual(LUMPS);
    expect(strikes.at(-1)!.way).toBe("stand");
  });

  it("are measured whole however much earth is back in them, and as what stands there once they are filled", async () => {
    await ready(OPEN);
    const [heap, mound] = (["heap", "mound"] as const).map((part) => models.outlineOf(`grave 4 ${part}`));
    expect(heap!.length).toBeGreaterThan(0);
    show({ ...OPEN, filled: 5 });
    expect(graves.outlineOf(4)).toEqual(heap);
    show(FILLED);
    expect(graves.outlineOf(4)).toEqual(mound);
    expect(graves.outlineOf(5)).toEqual([]);
  });

  it("are gone with whoever is to lie there no more", async () => {
    await ready(OPEN);
    graves.openings();
    graves.keepOnly((grave) => grave !== 4);
    expect([graves.has(4), PARTS.map(seen), graves.openings()]).toEqual([false, [0, 0, 0, 0], []]);
  });
});
