// @vitest-environment jsdom
import { ArcRotateCamera, NullEngine, PointLight, StandardMaterial, Texture } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { figureOf } from "../../../../src/application/figures";
import { NO_CAMP_ART } from "../../../../src/presentation/camp/campArt";
import type { CampArt } from "../../../../src/presentation/camp/campArt";
import { HORSESHOE_PLANNER } from "../../../../src/presentation/camp/campPlan";
import type { CampScene, CampSceneModel, CampTarget } from "../../../../src/presentation/camp/campScene";
import { babylonCampScene } from "../../../../src/presentation/camp/babylon/babylonCampScene";
import type { GroundTextures } from "../../../../src/presentation/camp/babylon/campGround";
import { tinyPart } from "../../admin/stage/tinyModels";

const IDS = ["gaping-jaw", "reliquary", "bell-tower"];
const plan = HORSESHOE_PLANNER.plan(IDS);
const fighter = (id: string, recovering = false) => ({ id, figure: figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), recovering });
const MODEL: CampSceneModel = {
  buildings: [
    { id: "gaping-jaw", name: "Gaping Jaw", kindName: "Gate", status: "built", level: 2, maxLevel: 3, levelLabel: "Level 2 of 3" },
    { id: "reliquary", name: "Reliquary", kindName: "Shrine", status: "unbuilt", level: 0, maxLevel: 2, levelLabel: "Not built" },
    { id: "bell-tower", name: "Bell tower", kindName: "Tower", status: "built", level: 1, maxLevel: 2, levelLabel: "Level 1 of 2" },
    { id: "nowhere", name: "Not on the plan", kindName: "Hut", status: "built", level: 1, maxLevel: 1, levelLabel: "Level 1 of 1" },
  ],
  band: [fighter("a"), fighter("b", true)],
  freePlaces: 2,
  selected: null,
};
/** The ground's textures: none are read in these tests. */
const EARTH: GroundTextures = { colour: "/earth.png", bumps: "/earth-bumps.png", metres: 3 };
const MODELS: CampArt = { ...NO_CAMP_ART, models: new Map([["bell-tower", "/bell.glb"], ["reliquary", "/reliquary.glb"]]) };

let engine: NullEngine;
let picks: CampTarget[];
let scene: CampScene;
let reads: string[];

/** Reads the bell tower's model; any other is missing. */
const read = (url: string) => {
  reads.push(url);
  return url === "/bell.glb" ? Promise.resolve(tinyPart(2)) : Promise.reject(new Error("no such model"));
};

function make(art: CampArt = MODELS, ground: GroundTextures = EARTH): CampScene {
  const maker = babylonCampScene(
    (canvas) => {
      engine = new NullEngine();
      expect(canvas.tagName).toBe("CANVAS");
      return engine;
    },
    read,
    ground,
  );
  scene = maker({ art, plan, bandPlaces: (count) => HORSESHOE_PLANNER.bandPlaces(plan, count) }, (target) => picks.push(target));
  return scene;
}

const drawn = (): Scene => {
  const [found] = engine.scenes;
  if (!found) throw new Error("No scene");
  return found;
};
const meshesNamed = (name: string) => drawn().meshes.filter((mesh) => mesh.name === name && !mesh.isDisposed());
const meshesStarting = (prefix: string) => drawn().meshes.filter((mesh) => mesh.name.startsWith(prefix) && !mesh.isDisposed());
const camera = (): ArcRotateCamera => {
  const found = drawn().activeCamera;
  if (!(found instanceof ArcRotateCamera)) throw new Error("No camera turning round the camp");
  return found;
};
/** How wide the canvas is laid out, in pixels, where a test needs it laid out. */
const CANVAS_WIDTH = 800;
/** Lets loads finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  picks = [];
  reads = [];
  // jsdom draws nothing on a canvas: a figure's card stays blank.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
});

afterEach(() => {
  scene.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the 3D camp", () => {
  it("draws the camp's ground, fire and each building on its plot: a house where no model is made, pegs where nothing is built", () => {
    const element = make(NO_CAMP_ART).element;
    scene.show(MODEL);
    expect(element.dataset["scene"]).toBe("3d");
    expect(element.dataset["state"]).toBe("ready");
    expect(meshesNamed("camp-ground")).toHaveLength(1);
    // The fire: stones round it, logs leaning together, tongues of flame, and sparks and smoke rising.
    expect(meshesStarting("camp-fire-stone").length).toBeGreaterThan(5);
    expect(meshesStarting("camp-fire-log").length).toBeGreaterThan(2);
    expect(meshesStarting("camp-fire-flame").length).toBeGreaterThan(1);
    expect(drawn().particleSystems.map((system) => system.name).toSorted()).toEqual(["camp-fire-smoke", "camp-fire-sparks"]);
    expect(drawn().particleSystems.every((system) => system.isStarted())).toBe(true);
    expect(meshesNamed("camp-walls")).toHaveLength(2);
    expect(meshesNamed("camp-banner")).toHaveLength(3);
    expect(meshesNamed("camp-plot")).toHaveLength(1);
    // A shadow under each built building on the plan, none under an empty plot; and the scorched earth round the fire.
    expect(meshesNamed("camp-shadow")).toHaveLength(3);
    expect([...element.querySelectorAll("[data-plot]")].map((plate) => plate.getAttribute("data-plot"))).toEqual(IDS);
  });

  it("draws the ground in the earth's textures, repeated every few metres, and leaves the bumps out where the earth has none", () => {
    make(NO_CAMP_ART);
    const [ground] = meshesNamed("camp-ground");
    const earth = ground?.material as StandardMaterial;
    const colour = earth.diffuseTexture as Texture;
    const bumps = earth.bumpTexture as Texture;
    expect(colour.url).toBe(EARTH.colour);
    expect(bumps.url).toBe(EARTH.bumps);
    const groundWidth = ground?.getBoundingInfo().boundingBox.extendSize.x ?? 0;
    expect(colour.uScale).toBeCloseTo((groundWidth * 2) / EARTH.metres);
    expect(bumps.uScale).toBe(colour.uScale);
    scene.dispose();
    make(NO_CAMP_ART, { ...EARTH, bumps: null });
    const [plainGround] = meshesNamed("camp-ground");
    expect((plainGround?.material as StandardMaterial | undefined)?.bumpTexture).toBeNull();
  });

  it("lets the camera turn all the way round the camp, but not tilt under the ground or look straight down", () => {
    make();
    scene.show(MODEL);
    const start = camera().alpha;
    camera().alpha = start + Math.PI;
    drawn().render();
    expect(camera().alpha).toBeCloseTo(start + Math.PI);
    camera().alpha = start - Math.PI * 1.5;
    drawn().render();
    expect(camera().alpha).toBeCloseTo(start - Math.PI * 1.5);
    camera().beta = 0;
    drawn().render();
    expect(camera().beta).toBeGreaterThan(0);
    camera().beta = Math.PI / 2;
    drawn().render();
    expect(camera().beta).toBeLessThan(Math.PI / 2);
  });

  it("flickers the fire's light as time goes by", () => {
    make();
    const light = drawn().lights.find((candidate) => candidate instanceof PointLight);
    const clock = vi.spyOn(performance, "now");
    const brightnessAt = (ms: number) => {
      clock.mockReturnValue(ms);
      drawn().render();
      return light?.intensity ?? 0;
    };
    const brightness = [0, 70, 140, 210, 280].map(brightnessAt);
    expect(new Set(brightness).size).toBeGreaterThan(1);
    expect(Math.min(...brightness)).toBeGreaterThan(0);
  });

  it("draws a built building's model where one is made, and a house where its model can't be read", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const element = make().element;
    scene.show({ ...MODEL, buildings: MODEL.buildings.map((building) => (building.id === "reliquary" ? { ...building, level: 1 } : building)) });
    expect(element.dataset["state"]).toBe("loading");
    await settle();
    await settle();
    expect(element.dataset["state"]).toBe("ready");
    expect(reads.toSorted()).toEqual(["/bell.glb", "/reliquary.glb"]);
    expect(meshesNamed("camp-model")).toHaveLength(0);
    expect(drawn().transformNodes.filter((node) => node.name === "camp-model")).toHaveLength(1);
    expect(meshesNamed("camp-walls")).toHaveLength(2);
  });

  it("floats a building's plate just over its model's top once the model has loaded", async () => {
    // jsdom lays nothing out: give the canvas a width, so plates land somewhere on it.
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(CANVAS_WIDTH);
    make();
    scene.show(MODEL);
    /** How far down the screen the bell tower's plate stands, in pixels. */
    const plateDown = (): number => {
      drawn().render();
      const transform = scene.element.querySelector<HTMLElement>('[data-plot="bell-tower"]')?.style.transform ?? "";
      return Number(/translate\([^,]+, ([-\d.]+)px\)/.exec(transform)?.[1]);
    };
    const overStandIn = plateDown();
    await settle();
    // The model is flatter than the stand-in's roof, so its plate comes down to it.
    expect(plateDown()).toBeGreaterThan(overStandIn);
  });

  it("stands the band round the fire as painted figures, with a place to hire into, each a button laid over the canvas", () => {
    const element = make().element;
    scene.show(MODEL);
    expect(meshesNamed("camp-figure")).toHaveLength(2);
    expect(element.querySelectorAll("[data-fighter]")).toHaveLength(2);
    expect(element.querySelectorAll(".camp-hire")).toHaveLength(1);
    drawn().render();
    const plate = element.querySelector<HTMLElement>('[data-plot="gaping-jaw"]');
    expect(plate?.style.transform).toContain("translate(");
  });

  it("reports what the player clicks, and marks the one picked", () => {
    const element = make().element;
    scene.show(MODEL);
    element.querySelector<HTMLButtonElement>('[data-plot="reliquary"]')?.click();
    element.querySelector<HTMLButtonElement>('[data-fighter="b"]')?.click();
    element.querySelector<HTMLButtonElement>(".camp-hire")?.click();
    expect(picks).toEqual([{ kind: "building", id: "reliquary" }, { kind: "fighter", id: "b" }, { kind: "hire" }]);
    scene.show({ ...MODEL, selected: { kind: "fighter", id: "b" } });
    expect(element.querySelector('[data-fighter="b"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(element.querySelector('[data-plot="reliquary"]')?.getAttribute("aria-pressed")).toBe("false");
  });

  it("is told only what changed: a building built again, a fighter gone, the band full", () => {
    const element = make(NO_CAMP_ART).element;
    scene.show(MODEL);
    const bell = element.querySelector('[data-plot="bell-tower"]');
    const jaw = element.querySelector('[data-plot="gaping-jaw"]');
    scene.show({ ...MODEL, buildings: MODEL.buildings.map((building) => (building.id === "gaping-jaw" ? { ...building, level: 3 } : building)), band: [fighter("a")], freePlaces: 0 });
    expect(element.querySelector('[data-plot="bell-tower"]')).toBe(bell);
    expect(element.querySelector('[data-plot="gaping-jaw"]')).not.toBe(jaw);
    expect(meshesNamed("camp-banner")).toHaveLength(4);
    expect(element.querySelectorAll("[data-fighter]")).toHaveLength(1);
    expect(meshesNamed("camp-figure")).toHaveLength(1);
    expect(element.querySelectorAll(".camp-hire")).toHaveLength(0);
  });

  it("keeps its engine, once put away, until the models still loading have ended", async () => {
    let finish: (model: Uint8Array) => void = () => undefined;
    const slow = (url: string) => {
      reads.push(url);
      return new Promise<Uint8Array>((resolve) => {
        finish = resolve;
      });
    };
    const maker = babylonCampScene(
      () => {
        engine = new NullEngine();
        return engine;
      },
      slow,
      EARTH,
    );
    scene = maker({ art: { ...NO_CAMP_ART, models: new Map([["bell-tower", "/bell.glb"]]) }, plan, bandPlaces: (count) => HORSESHOE_PLANNER.bandPlaces(plan, count) }, (target) => picks.push(target));
    scene.show(MODEL);
    scene.dispose();
    expect(scene.element.isConnected).toBe(false);
    expect(engine.scenes).toHaveLength(1);
    finish(tinyPart(2));
    await vi.waitFor(() => expect(engine.scenes).toHaveLength(0));
  });

  it("stops drawing and takes its canvas away when disposed", async () => {
    const element = make().element;
    document.body.append(element);
    scene.show(MODEL);
    scene.dispose();
    expect(element.isConnected).toBe(false);
    await vi.waitFor(() => expect(engine.scenes).toHaveLength(0));
  });
});
