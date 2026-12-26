import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../../../src/presentation/battle/babylon/modelLibrary";
import { CampModels } from "../../../../../src/presentation/camp/babylon/campModels";
import type { Strike } from "../../../../../src/presentation/camp/babylon/raising/construction";
import { OpenGraves } from "../../../../../src/presentation/camp/babylon/raising/openGraves";
import { tinyBuilding } from "../../../admin/stage/tinyModels";
import { settle } from "../campFixtures";

const FILES: Readonly<Record<string, Uint8Array>> = {
  // The clods at its edge, the hole, and the earth out of it.
  "/open.glb": tinyBuilding([{ way: "set", turn: 0 }, { way: "dig", turn: 0.3 }, { way: "heap", turn: 0.6 }]),
  "/cross.glb": tinyBuilding([{ way: "heap", turn: 0 }, { way: "stand", turn: 0.7 }]),
};
const PLACE = { x: -20, z: 3, turn: 0, height: 0 };
const DUG = { open: { ...PLACE, model: "/open.glb" }, mound: { ...PLACE, model: "/cross.glb" } };
const FRAME = 0.05;
const WHILE = 20;

let engine: NullEngine;
let scene: Scene;
let models: CampModels;
let graves: OpenGraves;
let strikes: Strike[];
let filled: number;

beforeEach(async () => {
  engine = new NullEngine();
  scene = new Scene(engine);
  [strikes, filled] = [[], 0];
  models = new CampModels(scene, new ModelLibrary(scene, (url) => Promise.resolve(FILES[url]!)), { still: () => undefined }, () => undefined, () => 0);
  graves = new OpenGraves(models, { strike: (strike) => strikes.push(strike), stir: () => undefined, filled: () => (filled += 1) });
  graves.dig(4, DUG);
  await vi.waitFor(() => expect(models.loading).toBe(false));
  await settle();
});
afterEach(() => {
  scene.dispose();
  engine.dispose();
});

const pass = (seconds: number) => {
  for (let at = 0; at < seconds; at += FRAME) graves.update(FRAME);
};
/** How wide and how high each piece of a grave's hole or mound is now, 0 for one out of sight; null once it is gone. */
const piecesOf = (what: "open" | "mound") => {
  const node = scene.transformNodes.find(({ name }) => name === `grave 4 ${what}`);
  const corners = node?.getChildMeshes().find((mesh) => mesh.getTotalVertices() > 0)?.getVerticesData("position");
  if (!corners) return null;
  return Array.from({ length: corners.length / 9 }, (_, piece) => {
    const [across, up] = [0, 1].map((axis) => [0, 1, 2].map((corner) => corners[piece * 9 + corner * 3 + axis] as number)) as [number[], number[]];
    return { wide: Math.max(...across) - Math.min(...across), high: Math.max(...up) - Math.min(...up) };
  });
};
const inSight = (what: "open" | "mound") => piecesOf(what)?.map(({ wide }) => wide > 0) ?? null;

describe("the graves that are filled in before the player's eyes", () => {
  it("stay open, with no mound on them, until somebody fills them", () => {
    pass(WHILE);
    expect([inSight("open"), inSight("mound"), filled]).toEqual([[true, true, true], [false, false], 0]);
  });

  it("have the earth go back into the hole before the clods at its edge, and only then somebody put up what marks them", () => {
    const come: number[] = [];
    for (let at = 0; at < WHILE; at += FRAME) {
      graves.fill(4, at / WHILE);
      graves.update(FRAME);
      const [clod, hole, earth] = piecesOf("open")!;
      if (!clod?.wide) expect([hole!.wide, earth!.high].every((size) => size < 0.95)).toBe(true);
      inSight("mound")!.forEach((is, piece) => is && !come.includes(piece) && come.push(piece));
    }
    expect(come).toEqual([0, 1]);
    graves.fill(4, 1);
    pass(WHILE);
    expect([inSight("open"), inSight("mound"), filled]).toEqual([null, [true, true], 1]);
    expect(graves.has(4)).toBe(true);
    expect(strikes.map(({ way }) => way)).toContain("stand");
  });

  it("are measured whole however much earth is back in them, and as what stands there once they are filled", () => {
    const [open, mound] = (["open", "mound"] as const).map((what) => models.outlineOf(`grave 4 ${what}`));
    expect(open!.length).toBeGreaterThan(0);
    graves.fill(4, 0.6);
    pass(WHILE);
    expect(graves.outlineOf(4)).toEqual(open);
    graves.fill(4, 1);
    pass(WHILE);
    expect(graves.outlineOf(4)).toEqual(mound);
    expect(graves.outlineOf(5)).toEqual([]);
  });

  it("go no further than they are filled", () => {
    graves.fill(4, 0.3);
    pass(WHILE);
    expect([inSight("mound"), filled]).toEqual([[true, false], 0]);
  });

  it("are gone with whoever is to lie there no more", () => {
    graves.keepOnly((grave) => grave !== 4);
    expect([graves.has(4), inSight("open"), inSight("mound")]).toEqual([false, null, null]);
  });
});
