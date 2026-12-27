import { Frustum, NullEngine, Scene, TargetCamera, Vector3 } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../../../src/presentation/battle/babylon/modelLibrary";
import { CampModels } from "../../../../../src/presentation/camp/babylon/campModels";
import { BuildingSites } from "../../../../../src/presentation/camp/babylon/raising/buildingSites";
import type { Strike } from "../../../../../src/presentation/camp/babylon/raising/construction";
import type { BuildingWorks } from "../../../../../src/presentation/camp/road/buildingWorks";
import { tinyBuilding } from "../../../admin/stage/tinyModels";
import { settle } from "../campFixtures";

/** Each piece is a triangle, a metre high, so what is up can be read off the corners in sight. */
const FILES: Readonly<Record<string, Uint8Array>> = {
  "/empty.glb": tinyBuilding([{ way: "set", turn: 0 }]),
  // Its posts come before its boards, whatever their order in the model.
  "/forge-1.glb": tinyBuilding([{ way: "knock", turn: 0.6 }, { way: "stand", turn: 0 }, { way: "stand", turn: 0.3 }]),
  // The first of its pieces is the second of the level below, half as large and two metres to the side.
  "/forge-2.glb": tinyBuilding([{ way: "stand", turn: 0.2, stood: [1, 2, 0, 0, 0.5] }, { way: "rise", turn: 0 }]),
};
const EMPTY: BuildingWorks = { level: 0, model: "/empty.glb", over: "/empty.glb", share: 1 };
const FIRST: BuildingWorks = { level: 1, model: "/forge-1.glb", over: "/empty.glb", share: 1 };
const SECOND: BuildingWorks = { level: 2, model: "/forge-2.glb", over: "/forge-1.glb", share: 1 };
const PLOT = { x: 40, z: 60, turn: 0, height: 0 };
const FRAME = 0.05;
/** Longer than any building takes. */
const WHILE = 14;

let engine: NullEngine;
let scene: Scene;
let models: CampModels;
let seen: Map<string, BuildingWorks>;
let told: string[];
let strikes: Strike[];
let sites: BuildingSites;
let atOnce: boolean;
/** Whether the work is to wait for somebody. */
let waitedFor: string | null;

const makeSites = () =>
  new BuildingSites(models, seen, {
    begin: () => told.push("begins"),
    ready: () => told.push("ready"),
    waits: (id) => id === waitedFor,
    strike: (strike) => strikes.push(strike),
    stir: () => undefined,
    rest: (_id, raised) => told.push(raised ? "raised" : "rests"),
  }, () => atOnce);

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  [seen, told, strikes, atOnce, waitedFor] = [new Map(), [], [], false, null];
  models = new CampModels(scene, new ModelLibrary(scene, (url) => (FILES[url] ? Promise.resolve(FILES[url]) : Promise.reject(new Error("no such model")))), { still: () => undefined }, () => undefined, () => 0);
  sites = makeSites();
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
  vi.restoreAllMocks();
});

const show = async (works: BuildingWorks) => {
  sites.show("forge", works, PLOT);
  await expect.poll(() => models.loading).toBe(false);
  await settle();
};
const pass = (seconds: number) => {
  for (let at = 0; at < seconds; at += FRAME) sites.update(FRAME);
};
/** Which pieces of a model are in sight, by whether their corners are apart, and how high each reaches. */
const piecesOf = (model: string) => {
  const node = scene.transformNodes.find(({ name }) => name === `building forge: ${model}`);
  const corners = node?.getChildMeshes().find((mesh) => mesh.getTotalVertices() > 0)?.getVerticesData("position");
  return corners
    ? Array.from({ length: corners.length / 9 }, (_, index) => {
      const own = [...corners].slice(index * 9, index * 9 + 9);
      const [xs, ys] = [0, 1].map((axis) => own.filter((__, at) => at % 3 === axis)) as [number[], number[]];
      return { wide: Math.max(...xs) - Math.min(...xs), top: Math.max(...ys), left: Math.min(...xs) };
    })
    : null;
};
const isWhole = (model: string) => piecesOf(model)?.every(({ wide, top }) => Math.abs(wide - 1) < 0.001 && Math.abs(top - 1) < 0.001) ?? false;
const inSight = (model: string) => piecesOf(model)?.map(({ wide }) => wide > 0) ?? [];

describe("the camp's building sites", () => {
  it("have what is there when first seen stand there at once, with nothing said of it", async () => {
    await show(SECOND);
    pass(1);
    expect(isWhole("/forge-2.glb")).toBe(true);
    expect([sites.busy, sites.levelOf("forge"), told, strikes]).toEqual([false, 2, [], []]);
  });

  it("have a new building go up piece by piece, each in its turn, in place of the empty plot", async () => {
    await show(EMPTY);
    await show(FIRST);
    pass(FRAME);
    expect([sites.busy, sites.levelOf("forge")]).toEqual([true, 0]);
    expect(inSight("/forge-1.glb")).toEqual([false, false, false]);
    const order: number[] = [];
    for (let at = 0; at < WHILE; at += FRAME) {
      sites.update(FRAME);
      inSight("/forge-1.glb").forEach((seenNow, piece) => seenNow && !order.includes(piece) && order.push(piece));
    }
    expect(order).toEqual([1, 2, 0]);
    expect(isWhole("/forge-1.glb")).toBe(true);
    expect(piecesOf("/empty.glb")).toBeNull();
    expect([sites.busy, sites.levelOf("forge"), told]).toEqual([false, 1, ["begins", "ready", "raised"]]);
    // The plot's peg falls as it is cleared away, and each new piece strikes once, as it lands.
    expect(strikes.filter(({ direction }) => direction === "down").map(({ way }) => way)).toEqual(["set"]);
    expect(strikes.filter(({ direction }) => direction === "up").map(({ way }) => way)).toEqual(["stand", "stand", "knock"]);
  });

  it("keep what the level below has in common, which moves to its new place and strikes nothing", async () => {
    await show(FIRST);
    await show(SECOND);
    pass(FRAME);
    const [kept] = piecesOf("/forge-2.glb") ?? [];
    expect(kept?.wide).toBeCloseTo(0.5);
    expect(kept?.left).toBeGreaterThan(1);
    expect(inSight("/forge-1.glb")[1], "it is drawn once").toBe(false);
    pass(WHILE);
    expect(isWhole("/forge-2.glb")).toBe(true);
    expect(strikes.map(({ way, direction }) => `${way} ${direction}`).sort()).toEqual(["knock down", "rise up", "stand down"]);
  });

  it("have a building torn down to what stood there before, however far", async () => {
    await show(SECOND);
    await show(FIRST);
    expect(sites.levelOf("forge")).toBe(1);
    pass(WHILE);
    expect([isWhole("/forge-1.glb"), piecesOf("/forge-2.glb"), told]).toEqual([true, null, ["begins", "ready", "rests"]]);
    await show(SECOND);
    pass(WHILE);
    await show(EMPTY);
    expect(sites.levelOf("forge")).toBe(0);
    pass(WHILE);
    expect([isWhole("/empty.glb"), piecesOf("/forge-2.glb"), sites.busy]).toEqual([true, null, false]);
  });

  it("stop half way with a building that takes several missions, and go on from there", async () => {
    await show(EMPTY);
    await show({ ...FIRST, share: 0.5 });
    pass(WHILE);
    expect(inSight("/forge-1.glb")).toEqual([false, true, true]);
    expect([sites.busy, sites.levelOf("forge"), told]).toEqual([false, 0, ["begins", "ready", "rests"]]);
    // Seen anew, as after a battle, it stands as far as it had come, and what was done meanwhile is still shown.
    models.keepOnly(() => false);
    sites = makeSites();
    await show({ ...FIRST, share: 0.5 });
    pass(FRAME);
    expect(inSight("/forge-1.glb")).toEqual([false, true, true]);
    told = [];
    await show(FIRST);
    pass(WHILE);
    expect([isWhole("/forge-1.glb"), sites.levelOf("forge"), told]).toEqual([true, 1, ["begins", "ready", "raised"]]);
  });

  it("wait with the work for whoever is on the way to watch it, what stood there still standing, and knowing the room it will take", async () => {
    await show(EMPTY);
    waitedFor = "forge";
    await show(FIRST);
    pass(WHILE);
    expect([sites.busy, told]).toEqual([true, ["begins", "ready"]]);
    expect([isWhole("/empty.glb"), inSight("/forge-1.glb"), strikes]).toEqual([true, [false, false, false], []]);
    expect(Math.max(...sites.cornersOf("forge").map(({ y }) => y))).toBeCloseTo(1, 1);
    waitedFor = null;
    pass(WHILE);
    expect([isWhole("/forge-1.glb"), told.at(-1)]).toEqual([true, "raised"]);
  });

  it("show what changed while the player was away once they are back", async () => {
    await show(FIRST);
    models.keepOnly(() => false);
    sites = makeSites();
    await show(SECOND);
    pass(FRAME);
    expect(sites.busy).toBe(true);
    expect(isWhole("/forge-2.glb")).toBe(false);
  });

  it("turn back from where they are when a building is given up while it goes up", async () => {
    await show(EMPTY);
    await show(FIRST);
    pass(1);
    const up = inSight("/forge-1.glb").filter(Boolean).length;
    expect(up).toBeGreaterThan(0);
    await show(EMPTY);
    pass(FRAME);
    expect(inSight("/forge-1.glb").filter(Boolean).length).toBeLessThanOrEqual(up);
    pass(WHILE);
    expect([isWhole("/empty.glb"), piecesOf("/forge-1.glb"), told.at(-1)]).toEqual([true, null, "rests"]);
  });

  it("change at once for a player who would rather see nothing move", async () => {
    atOnce = true;
    await show(EMPTY);
    await show(FIRST);
    pass(FRAME);
    expect([isWhole("/forge-1.glb"), sites.busy, sites.levelOf("forge"), told, strikes]).toEqual([true, false, 1, [], []]);
  });

  it("cover what the whole building will, from its first piece on", async () => {
    await show(EMPTY);
    await show(FIRST);
    pass(FRAME);
    const covers = sites.outlineOf("forge").map(({ x }) => x);
    expect(Math.max(...covers) - Math.min(...covers)).toBeCloseTo(3);
    expect(sites.topOf("forge")).toBeCloseTo(1, 1);
  });

  it("take up the room of the whole building while it goes up, and no more than the plot's once it is gone", async () => {
    const wide = () => {
      const across = sites.cornersOf("forge").map(({ x }) => x);
      return Math.max(...across) - Math.min(...across);
    };
    await show(EMPTY);
    const plot = wide();
    await show(FIRST);
    pass(FRAME);
    const whole = wide();
    expect(whole).toBeGreaterThan(plot);
    pass(WHILE);
    expect(wide()).toBeCloseTo(whole);
    await show(EMPTY);
    pass(WHILE);
    expect(wide()).toBeCloseTo(plot);
  });

  it("have a building seen where it stands once it is up, however near the viewer comes", async () => {
    await show(EMPTY);
    await show(FIRST);
    pass(WHILE);
    const viewer = new TargetCamera("near", new Vector3(PLOT.x, 1, PLOT.z - 5), scene);
    const inSight = Frustum.GetPlanes(viewer.getViewMatrix(true).multiply(viewer.getProjectionMatrix(true)));
    const meshes = models.meshesOf("building forge: /forge-1.glb")?.filter((mesh) => mesh.getTotalVertices() > 0) ?? [];
    expect(meshes.map((mesh) => mesh.alwaysSelectAsActiveMesh || mesh.isInFrustum(inSight))).toEqual([true]);
  });

  it("have a building whose model can't be read simply stand as well as it can", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await show(EMPTY);
    await show({ ...FIRST, model: "/nowhere.glb" });
    pass(1);
    expect([sites.busy, sites.levelOf("forge"), strikes]).toEqual([false, 1, []]);
  });
});
