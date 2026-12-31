// @vitest-environment jsdom
import type { Mesh, TargetCamera } from "@babylonjs/core";
import { PointLight } from "@babylonjs/core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { figureOf } from "../../../../src/application/presenters/figures";
import type { AfterBattleView, ClientSeen, Find, Fought, Haul, LootTold, Payment } from "../../../../src/presentation/afterBattle/afterBattleView";
import { bandAtGate } from "../../../../src/presentation/afterBattle/atGate/bandAtGate";
import { movesOnceOver } from "../../../../src/presentation/afterBattle/movesOnceOver";
import { RecordingDesk } from "../../../../src/presentation/battle/babylon/moves/recordingDesk";
import { injured } from "../../../../src/presentation/battle/injuredFigure";
import { babylonCamps } from "../../../../src/presentation/camp/babylon/babylonCamp";
import { pixelArt, smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import { PriceTag } from "../../../../src/presentation/afterBattle/priceTag";
import type { MovesAsked, MoveSource } from "../../../../src/presentation/figures/moves/recordedMove";
import { neverJumps } from "../../../../src/presentation/camp/framePace";
import { lookOf, seenBy } from "../../../../src/presentation/space/eye";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { TagOver } from "../../../../src/presentation/ui/parts/tagOver";
import { box, pressable } from "../../../../src/presentation/ui/pieces";
import type { Place } from "../../../../src/presentation/ui/place";
import { pageView } from "../../../../src/presentation/dom/ui/pageView";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { eyeOf } from "../../support/eyeOf";
import { nowhere, placeAt } from "../../support/placeAt";
import { CAMP_CLIPS, LOOK, PICTURES } from "../camp/campFixtures";
import { NullStage } from "../camp/nullStage";

const FRAME_TIME = 100;
const SECOND = 10;
/** Frames enough to have everybody made ready, or to be done with whatever moves. */
const LONG = 25;
/** Frames enough for somebody to walk over, kneel down, get up again and walk back, in as great a hurry as this. */
const VERY_LONG = 20;
const HURRIED = 10;
const CLIPS = ["idle", "walk", "tend", "cling", "go-limp", "get-up", "empty-pocket", "unpack", "exult", "talk", "refuse", "carry", "carry-walk", "carry-throw", "at-desk", "stamp", "look-up", "carry-look-up"];
/** Somebody has a painting in both arms, somebody else two cups in their pack. */
const finds = (large: string | null, small: string | null): readonly Find[] => [
  { lootId: "painting", spoil: 0, share: 1, funds: 120, by: large, inArms: true, isCoin: false, price: new PriceTag("40 gold") },
  { lootId: "cup", spoil: 1, share: 0.5, funds: 40, by: small, inArms: false, isCoin: false, price: new PriceTag("40 gold") },
  { lootId: "cup", spoil: 1, share: 0.5, funds: 40, by: small, inArms: false, isCoin: false, price: new PriceTag("40 gold") },
];
const PAY: readonly Payment[] = [{ lootId: "gold", spoil: 2, share: 1, funds: 60, pieces: 60, isCoin: true }, { lootId: "toe", spoil: 3, share: 1, funds: 30, pieces: 2, isCoin: false }];
const client = (isServed: boolean, broughtBy: string | null): ClientSeen => ({ villagerId: "priest", tag: box({ marks: { testid: "client" } }), isServed, takes: broughtBy === null ? null : { propId: "reliquary", broughtBy } });

const person = (id: string, fell: boolean, recruitId = "rioter"): Fought => ({ id, recruitId, lastingInjuries: [], scar: null, fell, fate: null, figure: figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), over: new TagOver(id, () => ({ tag: pressable({ marks: { fighter: id }, press: () => undefined }) })) });

/** The made-up figure, its model's head being the patch that shows once an eye is lost. */
const onceBlinded: typeof LOOK.figureOf = (fighter) => {
  const figure = LOOK.figureOf(fighter);
  return figure && injured({ ...figure, show: ["body"], marks: { blinded: { adds: ["head"] } } }, "villagerId" in fighter ? [] : fighter.lastingInjuries);
};

let art = smoothArt;
let stage: NullStage;
let view: AfterBattleView;
let fought: readonly Fought[];
let haul: Omit<Haul, "sum">;
/** The view on the page. */
let page: HTMLElement;
/** Where it is written what came of the mission. */
let sheet: Place;
let arrive: () => void;

const read = (url: string) => {
  if (url === "/gate.glb") return new Promise<Uint8Array>((resolve) => (arrive = () => resolve(tinyPart(1))));
  return Promise.resolve(url === CAMP_CLIPS ? tinyClips(CLIPS) : url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};
const BLINDED = { ...LOOK, figureOf: onceBlinded };
const show = (still = false, moves?: MoveSource) => {
  view = bandAtGate({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read, moves }, drawn: art.camp }), still: () => still, pace: neverJumps })({ look: BLINDED, pictures: PICTURES }, fought, { ...haul, sum: box({ marks: { testid: "sum" } }) }, { room: nowhere(), sheet });
  page = elementOf(view.piece);
  document.body.append(page);
};
const seen = (what: string) => page.querySelector<HTMLElement>(`[${what}]`);
/** What the player reads and clicks of somebody. */
const tagOf = (id: string) => seen(`data-fighter="${id}"`)!;
/** What all of it comes to, hung over the chest. */
const sum = () => seen('data-testid="sum"');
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
  const at = seenBy(lookOf(eyeOf(stage.scene.activeCamera as TargetCamera)), 1200, 800);
  const coins = stage.scene.getMeshByName("coin") as Mesh;
  return coins.thinInstanceGetWorldMatrices().slice(0, coins.thinInstanceCount).flatMap((matrix) => at(matrix.multiply(coins.computeWorldMatrix(true)).getTranslation()) ?? []);
};
/** How tall somebody is to the pointer, in pixels. */
const tall = (id: string) => Number.parseFloat(tagOf(id).style.height);

beforeEach(() => {
  stage = new NullStage(1200, 800);
  sheet = nowhere();
  fought = [person("a", true), person("b", true), person("c", false)];
  haul = { finds: [], pay: [], client: null, customs: null };
});
afterEach(async () => {
  view.dispose();
  page.remove();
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
    expect(page.dataset["state"]).toBe("ready");
    expect(bodies()).toBe(3);
    for (const { id } of fought) {
      for (const shown of [tagOf(id), seen(`data-covers="${id}"`)]) expect(shown && shown.style.display !== "none" && shown.style.transform !== "").toBe(true);
    }
  });

  it("needs no moves until the first fate is told but those that could be asked for as they set out, whoever falls and whatever they bring", async () => {
    const desk = new RecordingDesk((url) => Promise.resolve(read(url)));
    const eachOf = ({ model, lent, clips, leftOut, still }: MovesAsked) => [...clips].map((clip) => JSON.stringify([model, lent, clip, [...leftOut], still]));
    const needed = new Set<string>();
    haul = { ...haul, finds: finds("c", "a") };
    show(false, {
      recorded: (asked) => {
        eachOf(asked).forEach((each) => needed.add(each));
        return desk.record(asked);
      },
      ahead: () => {},
    });
    await drawOpen();
    const ahead = new Set(movesOnceOver(BLINDED, fought).flatMap(eachOf));
    expect(needed.size).toBeGreaterThan(5);
    expect([...needed].filter((each) => !ahead.has(each))).toEqual([]);
    desk.dispose();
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
    sheet = placeAt(() => ({ left: 18, top: 66, right: 518, bottom: 566 }));
    show(true);
    await drawOpen();
    for (const tag of fought.map(({ id }) => tagOf(id))) {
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

  /** Has the loot brought in a hurry, and says what is told of it, in its order. */
  const bring = async () => {
    const heard: string[] = [];
    const landed = [0, 0, 0, 0];
    const told: LootTold = {
      answered: () => heard.push("answered"),
      thrownDown: ({ lootId }) => heard.push(`${lootId} thrown down`),
      landed: (spoil, share) => {
        landed[spoil]! += share;
        heard.push(`${["painting", "cup", "gold", "toe"][spoil]} landed`);
      },
    };
    const done = vi.fn();
    view.hurry(HURRIED);
    void view.bringLoot(told).then(done);
    await draw(1);
    expect(heard).toEqual([]);
    await draw(VERY_LONG * 2);
    expect(done).toHaveBeenCalledOnce();
    return { heard, landed };
  };

  it("has everybody throw what they carried out onto a pile, and sells it off it thing by thing, the last on top first", async () => {
    haul = { ...haul, finds: finds("a", "b") };
    fought = [person("a", false), person("b", false), person("c", false)];
    show();
    await drawOpen();
    expect(drawnOf("coin")).toBe(0);
    const { heard, landed } = await bring();
    expect(landed.slice(0, 2)).toEqual([1, 1]);
    const thrown = heard.filter((each) => each.endsWith("thrown down"));
    expect(thrown.toSorted()).toEqual(["cup thrown down", "cup thrown down", "painting thrown down"]);
    expect(heard.slice(0, 3)).toEqual(thrown);
    expect(heard.slice(3)).toEqual(thrown.toReversed().map((each) => each.replace("thrown down", "landed")));
    expect(drawnOf("coin")).toBeGreaterThan(20);
  });

  it("has whoever had the mission done answer first, pay, and take what they asked for, which stays with them", async () => {
    haul = { finds: finds("a", "b"), pay: PAY, client: client(true, "c"), customs: null };
    fought = [person("a", false), person("b", false), person("c", false)];
    show();
    await drawOpen();
    expect(bodies()).toBe(4);
    expect(seen('data-testid="client"')).not.toBeNull();
    const { heard, landed } = await bring();
    expect(heard[0]).toBe("answered");
    for (const share of landed) expect(share).toBeCloseTo(1);
    // All they pay is in the chest before anything of the band's is sold.
    const [lastPaid, firstSold] = [heard.findLastIndex((each) => /^(gold|toe) landed/.test(each)), heard.findIndex((each) => /^(painting|cup) landed/.test(each))];
    expect(lastPaid).toBeLessThan(firstSold);
  });

  it("has them answer and pay nothing where it wasn't done", async () => {
    haul = { finds: [], pay: [], client: client(false, null), customs: null };
    show();
    await drawOpen();
    const { heard, landed } = await bring();
    expect(heard).toEqual(["answered"]);
    expect(landed).toEqual([0, 0, 0, 0]);
    expect(sum()).toBeNull();
  });

  it("goes up to the desk of Hell's customs until it is stamped, who ask whoever stands there before them, where nobody else's words are seen, and to the loot after, where theirs aren't", async () => {
    haul = { finds: finds("a", "c"), pay: PAY, client: client(true, "c"), customs: { villagerId: "priest", tag: box({ marks: { testid: "customs" } }), asks: "Anything?" } };
    fought = [person("a", false), person("b", false), person("c", false)];
    show();
    await drawOpen();
    const [asks, pays] = ['data-testid="customs"', 'data-testid="client"'];
    expect([seen(asks), seen(pays)]).not.toContain(null);
    expect(bodies()).toBe(5);
    const [stamped, over] = [vi.fn(), vi.fn()];
    void view.declare(stamped).then(over);
    await draw(SECOND);
    expect(stamped).not.toHaveBeenCalled();
    expect([seen(asks) === null, seen(pays) === null, sum() === null]).toEqual([false, true, true]);
    const spoken = () => seen('data-testid="spoken"')?.textContent;
    expect(spoken()).toBeUndefined();
    for (let frame = 0; frame < VERY_LONG && spoken() === undefined; frame += 1) await draw(1);
    expect(spoken()).toBe("Anything?");
    expect(stamped).not.toHaveBeenCalled();
    view.hurry(HURRIED);
    await draw(VERY_LONG * 2);
    expect(stamped).toHaveBeenCalledOnce();
    expect(over).toHaveBeenCalledOnce();
    void view.bringLoot({ answered: () => {}, thrownDown: () => {}, landed: () => {} });
    await draw(1);
    expect([seen(asks) === null, seen(pays) === null, sum() === null]).toEqual([true, false, false]);
    view.finish(new Map());
    await draw(1);
    expect([seen(asks), seen(pays)]).not.toContain(null);
  });

  it("hangs what all of it comes to over the chest, and nothing where there is none", async () => {
    show();
    await drawOpen();
    expect(sum()).toBeNull();
    view.dispose();
    await stage.leave();
    stage = new NullStage(1200, 800);
    haul = { finds: finds("c", "c"), pay: PAY, client: client(true, "c"), customs: null };
    show();
    await drawOpen();
    view.finish(new Map());
    await draw(LONG);
    const coins = coinsSeen();
    const [x, y] = [...sum()!.style.transform.matchAll(/([\d.]+)px/g)].map(([, pixels]) => Number(pixels));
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
    haul = { finds: finds("c", "c"), pay: PAY, client: client(true, "c"), customs: null };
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
