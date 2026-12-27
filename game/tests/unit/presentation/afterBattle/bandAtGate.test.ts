// @vitest-environment jsdom
import { PointLight } from "@babylonjs/core";
import type { Mesh, TargetCamera } from "@babylonjs/core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { figureOf } from "../../../../src/application/figures";
import type { AfterBattleView, Fought, Spoil } from "../../../../src/presentation/afterBattle/afterBattleView";
import { bandAtGate } from "../../../../src/presentation/afterBattle/babylon/bandAtGate";
import { injured } from "../../../../src/presentation/battle/injuredFigure";
import { pixelArt, smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import { lookOf, seenBy } from "../../../../src/presentation/camp/babylon/overlay";
import { neverJumps } from "../../../../src/presentation/camp/framePace";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { CAMP_CLIPS, LOOK, PICTURES } from "../camp/campFixtures";
import { NullStage } from "../camp/nullStage";

const FRAME_TIME = 100;
const SECOND = 10;
/** Frames enough to have everybody made ready, or to be done with whatever moves. */
const LONG = 25;
/** Frames enough for somebody to walk over, kneel down, get up again and walk back, in as great a hurry as this. */
const VERY_LONG = 20;
const HURRIED = 10;
const CLIPS = ["idle", "walk", "tend", "cling", "go-limp", "get-up", "empty-pocket", "exult"];
const LOOT: readonly Spoil[] = [{ lootId: "gold", pieces: 60 }, { lootId: "toe", pieces: 2 }];

const person = (id: string, fell: boolean, recruitId = "rioter"): Fought => ({ id, recruitId, lastingInjuries: [], scar: null, fell, fate: null, figure: figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), tag: document.createElement("button"), covering: document.createElement("div") });

/** The made-up figure, its model's head being the patch that shows once an eye is lost. */
const onceBlinded: typeof LOOK.figureOf = (fighter) => {
  const figure = LOOK.figureOf(fighter);
  return figure && injured({ ...figure, show: ["body"], marks: { blinded: { adds: ["head"] } } }, "villagerId" in fighter ? [] : fighter.lastingInjuries);
};

let art = smoothArt;
let stage: NullStage;
let view: AfterBattleView;
let fought: readonly Fought[];
let loot: readonly Spoil[];
/** What the loot comes to, hung over the chest. */
let sum: HTMLElement;
/** Where it is written what came of the mission. */
let sheet: HTMLElement;
let arrive: () => void;

const read = (url: string) => {
  if (url === "/gate.glb") return new Promise<Uint8Array>((resolve) => (arrive = () => resolve(tinyPart(1))));
  return Promise.resolve(url === CAMP_CLIPS ? tinyClips(CLIPS) : url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};
const show = (still = false) => {
  view = bandAtGate({ makeEngine: () => stage.engine, readModel: read, drawn: art.camp, still: () => still, pace: neverJumps })({ look: { ...LOOK, figureOf: onceBlinded }, pictures: PICTURES }, fought, { loot, sum }, { room: document.createElement("div"), sheet });
  document.body.append(view.element);
};
const draw = (frames: number) => stage.draw(frames, FRAME_TIME);
const drawOpen = async () => {
  await draw(1);
  arrive();
  await draw(LONG);
};
const camera = () => (stage.scene.activeCamera as TargetCamera).position.clone();
/** How many show a patch. */
const patched = () => stage.scene.meshes.filter((mesh) => mesh.name.endsWith("head")).reduce((sum, mesh) => sum + (mesh as Mesh).thinInstanceCount, 0);
/** How many bodies are drawn. */
const bodies = () => stage.scene.meshes.filter((mesh) => mesh.name.endsWith("body")).reduce((sum, mesh) => sum + (mesh as Mesh).thinInstanceCount, 0);
/** What is drawn many times over, by the names of its meshes: how often. */
const drawnOf = (name: string) => stage.scene.meshes.filter((mesh) => mesh.name.includes(name) && mesh.isVisible && mesh.isEnabled()).reduce((sum, mesh) => sum + (mesh as Mesh).thinInstanceCount, 0);
/** Where the coins are seen, in pixels. */
const coinsSeen = () => {
  const seen = seenBy(stage.scene.activeCamera!, lookOf(stage.scene.activeCamera!), 1200, 800);
  const coins = stage.scene.getMeshByName("coin") as Mesh;
  return coins.thinInstanceGetWorldMatrices().slice(0, coins.thinInstanceCount).flatMap((matrix) => seen(matrix.getTranslation()) ?? []);
};
/** How tall somebody is to the pointer, in pixels. */
const tall = (id: string) => Number.parseFloat(fought.find((each) => each.id === id)?.tag.style.height ?? "");

beforeEach(() => {
  stage = new NullStage(1200, 800);
  sheet = document.createElement("div");
  fought = [person("a", true), person("b", true), person("c", false)];
  loot = [];
  sum = document.createElement("div");
});
afterEach(async () => {
  view.dispose();
  await stage.leave();
});

describe.each([["ordinary 3D", smoothArt], ["pixel art", pixelArt(3)]])("the band before the gate in %s", (_, drawnIn) => {
  beforeAll(() => {
    art = drawnIn;
  });

  it("opens once everything is there, everybody with their tag on the page and covered to be pointed at", async () => {
    show();
    let isOpen = false;
    void view.opened.then(() => (isOpen = true));
    await draw(LONG);
    expect(isOpen).toBe(false);
    arrive();
    await draw(LONG);
    expect(isOpen).toBe(true);
    expect(view.element.dataset["state"]).toBe("ready");
    expect(bodies()).toBe(3);
    for (const { tag, covering } of fought) {
      for (const { isConnected, style } of [tag, covering]) expect(isConnected && style.display !== "none" && style.transform !== "").toBe(true);
    }
  });

  it("comes close to the one whose fate is awaited, and goes back to everybody after", async () => {
    show();
    await drawOpen();
    const before = camera();
    void view.awaitFate("a");
    await draw(LONG);
    const close = camera();
    expect(close.subtract(before).length()).toBeGreaterThan(1);
    view.beat();
    view.lookAtAll();
    await draw(LONG);
    expect(camera().subtract(before).length()).toBeLessThan(0.1);
  });

  it("has nobody behind the sheet on which it is written what came of the mission", async () => {
    vi.spyOn(sheet, "getBoundingClientRect").mockReturnValue(new DOMRect(18, 66, 500, 500));
    show(true);
    await drawOpen();
    for (const { tag } of fought) {
      const [middle, foot] = [...tag.style.transform.matchAll(/([\d.-]+)px/g)].map(([, pixels]) => Number(pixels)) as [number, number];
      const [wide, high] = [tag.style.width, tag.style.height].map((size) => Number.parseFloat(size)) as [number, number];
      expect(middle - wide / 2 > 518 || foot - high > 566).toBe(true);
    }
  });

  it("goes there at once for whoever wants no motion", async () => {
    show(true);
    await drawOpen();
    void view.awaitFate("b");
    await draw(1);
    const close = camera();
    await draw(SECOND);
    expect(camera().subtract(close).length()).toBeLessThan(0.01);
  });

  it("has everybody bring the loot to the chest, tells of each part as it lands, and is done once all of it has", async () => {
    loot = LOOT;
    fought = [person("a", false), person("b", false), person("c", false)];
    show();
    await drawOpen();
    const landed = [0, 0];
    const done = vi.fn();
    view.hurry(HURRIED);
    void view.bringLoot((spoil, share) => (landed[spoil]! += share)).then(done);
    await draw(2);
    expect(landed).toEqual([0, 0]);
    await draw(VERY_LONG);
    for (const share of landed) expect(share).toBeCloseTo(1);
    expect(done).toHaveBeenCalledOnce();
    expect(drawnOf("coin")).toBeGreaterThan(20);
  });

  it("hangs what the loot comes to over the chest, and nothing where there is none", async () => {
    show();
    await drawOpen();
    expect(sum.isConnected).toBe(false);
    view.dispose();
    await stage.leave();
    stage = new NullStage(1200, 800);
    loot = LOOT;
    show();
    await drawOpen();
    view.finish(new Map());
    await draw(LONG);
    const coins = coinsSeen();
    const [x, y] = [...sum.style.transform.matchAll(/([\d.]+)px/g)].map(([, pixels]) => Number(pixels));
    expect(coins.length).toBeGreaterThan(20);
    expect(x).toBeGreaterThan(Math.min(...coins.map((coin) => coin.x)));
    expect(x).toBeLessThan(Math.max(...coins.map((coin) => coin.x)));
    expect(y).toBeLessThan(Math.min(...coins.map((coin) => coin.y)));
  });

  it("raises whoever rose a level, one after another, and says when each does", async () => {
    fought = [person("a", false), person("b", false), person("c", false)];
    show();
    await drawOpen();
    const risen: string[] = [];
    const done = vi.fn();
    void view.raiseUp(["a", "c"], (id) => risen.push(id)).then(done);
    await draw(2);
    expect(risen).toHaveLength(1);
    expect(stage.scene.getMeshByName("light shafts")?.isVisible).toBe(true);
    view.hurry(HURRIED);
    await draw(VERY_LONG);
    expect(risen.toSorted()).toEqual(["a", "c"]);
    expect(done).toHaveBeenCalledOnce();
    expect(stage.scene.getMeshByName("light shafts")?.isVisible).toBe(false);
  });
});

describe("the fallen before the gate", () => {
  // Pixel art draws no fires and embers, which take most of a test's time.
  beforeEach(() => {
    art = pixelArt(3);
  });
  /** Awaits a fate until somebody is there, and shows it to its end. */
  const learn = async (id: string, fate: "dead" | "recovered" | "wounded") => {
    view.hurry(HURRIED);
    void view.awaitFate(id);
    await draw(VERY_LONG);
    void view.showFate(id, fate);
    await draw(VERY_LONG);
  };

  it("get up once their fate is seen only if they live", async () => {
    show();
    await drawOpen();
    const [lies, stands] = [tall("a"), tall("c")];
    expect(lies).toBeLessThan(stands / 2);
    await learn("a", "dead");
    await learn("b", "recovered");
    view.lookAtAll();
    await draw(LONG);
    expect(tall("a")).toBeLessThan(tall("b") / 2);
    expect(tall("b")).toBeGreaterThan(stands * 0.7);
  });

  it("show what marks them for good only once their fate is seen, what they came with from the start", async () => {
    fought = [{ ...person("a", true), scar: "blinded" }, { ...person("b", false), lastingInjuries: ["blinded"] }];
    show();
    await drawOpen();
    expect(patched()).toBe(1);
    view.hurry(HURRIED);
    void view.awaitFate("a");
    await draw(VERY_LONG);
    expect(patched()).toBe(1);
    void view.showFate("a", "scarred");
    await draw(VERY_LONG);
    expect(patched()).toBe(2);
    // Drawn anew with that fate known already, they show it from the start.
    view.dispose();
    await stage.leave();
    stage = new NullStage(1200, 800);
    fought = [{ ...person("a", true), scar: "blinded", fate: "scarred" }];
    show();
    await drawOpen();
    expect(patched()).toBe(1);
  });

  it("have their soul steam off them only when they die, which is gone after a while", async () => {
    show();
    await drawOpen();
    const steams = () => stage.scene.getMeshByName("vapour")?.isVisible ?? false;
    const seen = async (id: string, fate: "dead" | "wounded") => {
      void view.showFate(id, fate);
      let ever = false;
      for (let frame = 0; frame < LONG * 2; frame += 2) {
        await draw(2);
        ever ||= steams();
      }
      return ever;
    };
    expect(await seen("a", "wounded")).toBe(false);
    expect(await seen("b", "dead")).toBe(true);
    await draw(LONG);
    expect(steams()).toBe(false);
  });

  it("resolve what is awaited of them once it is seen, sooner for one who hurries", async () => {
    const framesUntilThere = async (times: number) => {
      show();
      view.hurry(times);
      await drawOpen();
      let there = false;
      void view.awaitFate("a").then(() => (there = true));
      let frames = 0;
      while (!there && frames < 500) {
        await draw(1);
        frames += 1;
      }
      return frames;
    };
    const always = await framesUntilThere(1);
    view.dispose();
    await stage.leave();
    stage = new NullStage(1200, 800);
    const hurried = await framesUntilThere(2.5);
    expect(always).toBeGreaterThan(SECOND);
    expect(hurried).toBeLessThan(always * 0.6);
  });

  it("are all as they will be in the end once a player skips the rest, with the loot in the chest and nothing awaited any more", async () => {
    loot = LOOT;
    show();
    await drawOpen();
    const done = vi.fn();
    void view.awaitFate("a").then(done);
    await draw(3);
    view.finish(new Map([["a", "dead"], ["b", "recovered"]]));
    await draw(LONG);
    expect(done).toHaveBeenCalledOnce();
    expect(tall("b")).toBeGreaterThan(tall("a"));
    expect(drawnOf("coin")).toBeGreaterThan(20);
    const settled = [tall("a"), tall("b"), tall("c")];
    await draw(LONG);
    expect([tall("a"), tall("b"), tall("c")]).toEqual(settled);
  });

  it("have the lamp over them, which hangs where it did once all is told", async () => {
    art = smoothArt;
    show();
    await drawOpen();
    const lights = () => stage.scene.lights.filter((light): light is PointLight => light instanceof PointLight).map(({ position, intensity }) => [...position.asArray(), intensity].map((value) => Math.round(value * 100) / 100));
    const before = lights();
    void view.awaitFate("a");
    await draw(LONG);
    expect(lights()).not.toEqual(before);
    view.lookAtAll();
    await draw(LONG);
    expect(lights()).toEqual(before);
  });

  it("are left out where they have no figure, without holding up the rest", async () => {
    fought = [person("a", true), person("ghost", true, "ghost")];
    show();
    await drawOpen();
    expect(bodies()).toBe(1);
    await learn("ghost", "dead");
    void view.awaitFate("nobody");
    await learn("a", "recovered");
    expect(bodies()).toBe(1);
  });
});
