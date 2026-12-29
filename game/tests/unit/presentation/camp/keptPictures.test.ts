// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PictureStore } from "../../../../src/domain/ports/pictureStore";
import type { PictureRoom } from "../../../../src/presentation/camp/campScene";
import { KeptPictures } from "../../../../src/presentation/camp/keptPictures";
import type { PictureTaker } from "../../../../src/presentation/camp/keptPictures";
import { LOOK, placeFor as place, settle, whoIsIn, WOMAN } from "./campFixtures";

const taker = { fighter: vi.fn<PictureTaker["fighter"]>(() => Promise.resolve("fighter.png")), relic: vi.fn<PictureTaker["relic"]>(() => Promise.resolve("relic.png")), weapon: vi.fn<PictureTaker["weapon"]>(() => Promise.resolve("weapon.png")), turned: vi.fn<PictureTaker["turned"]>(() => Promise.resolve()), rest: vi.fn<PictureTaker["rest"]>() };
const wanted = place(() => true);
/** A store that holds what it is given, by name, as one left from an earlier visit does. */
const storeOf = (held = new Map<string, string>()) => ({ held, read: vi.fn<PictureStore["read"]>((name) => Promise.resolve(held.get(name) ?? null)), keep: vi.fn<PictureStore["keep"]>((name, picture) => Promise.resolve(void held.set(name, picture))) });
/** A look in which each type is drawn as a figure of its own. */
const APART: typeof LOOK = { ...LOOK, figureOf: (likeness) => ({ ...WOMAN, body: `/${whoIsIn(likeness)}.glb` }) };

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("pictures of the camp", () => {
  it("loads what takes them only when the first is wanted, and takes each once", async () => {
    const load = vi.fn(() => Promise.resolve(taker));
    const pictures = new KeptPictures(load);
    expect(load).not.toHaveBeenCalled();
    expect(await pictures.fighter(LOOK, { recruitId: "rioter" }, false, wanted)).toBe("fighter.png");
    await pictures.fighter(LOOK, { recruitId: "rioter" }, false, wanted);
    // Another type drawn as the same figure needs no picture of its own.
    await pictures.fighter(LOOK, { recruitId: "looter" }, false, wanted);
    expect(taker.fighter).toHaveBeenCalledOnce();
    await pictures.fighter(LOOK, { recruitId: "rioter" }, true, wanted);
    expect(taker.fighter).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledOnce();
  });

  it("takes one at a time, and leaves out those nobody waits for any more until they are asked for again", async () => {
    const taken: ((url: string) => void)[] = [];
    const slow = { ...taker, fighter: () => new Promise<string>((resolve) => taken.push(resolve)) };
    const pictures = new KeptPictures(() => Promise.resolve(slow));
    let inCamp = true;
    const whileInCamp = place(() => inCamp);
    const [first, second, third] = ["rioter", "hag", "brute"].map((recruitId) => pictures.fighter(APART, { recruitId }, false, whileInCamp));
    // Asked for by two, a picture is taken while either still waits.
    void pictures.fighter(APART, { recruitId: "brute" }, false, wanted);
    await expect.poll(() => taken).toHaveLength(1);
    inCamp = false;
    taken[0]?.("first.png");
    expect(await first).toBe("first.png");
    expect(await second).toBeNull();
    await expect.poll(() => taken).toHaveLength(2);
    taken[1]?.("third.png");
    expect(await third).toBe("third.png");

    const again = pictures.fighter(APART, { recruitId: "hag" }, false, wanted);
    await expect.poll(() => taken).toHaveLength(3);
    taken[2]?.("second.png");
    expect(await again).toBe("second.png");
  });

  it("takes those somebody looks for before those only had ready, which wait for a moment of leisure", async () => {
    let rest: () => void = () => undefined;
    const leisure = () => new Promise<void>((resolve) => (rest = resolve));
    const pictures = new KeptPictures(() => Promise.resolve(taker), "made to fit", undefined, leisure);
    const whoWasTaken = () => taker.fighter.mock.calls.map(([, likeness]) => whoIsIn(likeness));
    const ahead = { ...wanted, isAhead: true };
    for (const recruitId of ["rioter", "hag", "brute", "looter"]) void pictures.fighter(APART, { recruitId }, false, ahead);
    await settle();
    expect(whoWasTaken()).toEqual([]);
    // One that somebody comes to look for meanwhile needn't wait any more.
    expect(await pictures.fighter(APART, { recruitId: "brute" }, false, wanted)).toBe("fighter.png");
    expect(await pictures.fighter(APART, { recruitId: "archer" }, false, wanted)).toBe("fighter.png");
    expect(whoWasTaken()).toEqual(["brute", "archer"]);
    await settle();
    rest();
    await settle();
    expect(whoWasTaken()).toEqual(["brute", "archer", "rioter"]);
    // Still more are to come, so what takes them stays.
    expect(taker.rest).not.toHaveBeenCalled();
  });

  it("tells a place whether a picture of its size is there already", async () => {
    const pictures = new KeptPictures(() => Promise.resolve(taker), "made to fit");
    const isThere: boolean[] = [];
    const asking = (width: number): PictureRoom => ({ ...wanted, laidOut: (says) => (isThere.push(says?.({ width, height: 200 }) ?? false), Promise.resolve({ width, height: 200 })) });
    for (const width of [300, 300, 200]) await pictures.weapon(LOOK, "ladle", asking(width));
    expect(isThere).toEqual([false, true, false]);
  });

  it("loads nothing for a picture nobody waits for, and takes none when they left while it loaded", async () => {
    const load = vi.fn(() => Promise.resolve(taker));
    expect(await new KeptPictures(load).fighter(LOOK, { recruitId: "rioter" }, false, place(() => false))).toBeNull();
    expect(load).not.toHaveBeenCalled();
    const leftMeanwhile = place(() => load.mock.calls.length === 0);
    expect(await new KeptPictures(load).fighter(LOOK, { recruitId: "rioter" }, false, leftMeanwhile)).toBeNull();
    expect(load).toHaveBeenCalledOnce();
    expect(taker.fighter).not.toHaveBeenCalled();
  });

  it("takes one picture for every place, unless each is made to fit places of one size", async () => {
    const small = place(() => true, 150, 100);
    const forAll = new KeptPictures(() => Promise.resolve(taker));
    await forAll.fighter(LOOK, { recruitId: "rioter" }, false, wanted);
    await forAll.fighter(LOOK, { recruitId: "rioter" }, false, small);
    expect(taker.fighter.mock.calls).toEqual([[LOOK, { recruitId: "rioter" }, false, null]]);
    taker.fighter.mockClear();
    const toFit = new KeptPictures(() => Promise.resolve(taker), "made to fit");
    await toFit.fighter(LOOK, { recruitId: "rioter" }, false, wanted);
    await toFit.fighter(LOOK, { recruitId: "rioter" }, false, wanted);
    await toFit.fighter(LOOK, { recruitId: "rioter" }, false, small);
    expect(taker.fighter.mock.calls).toEqual([[LOOK, { recruitId: "rioter" }, false, { width: 300, height: 200 }], [LOOK, { recruitId: "rioter" }, false, { width: 150, height: 100 }]]);
  });

  it("takes a relic's once too, to fit its place, and none of loot with no model", async () => {
    const pictures = new KeptPictures(() => Promise.resolve(taker), "made to fit");
    expect([await pictures.relic(LOOK, "toe", wanted), await pictures.relic(LOOK, "toe", wanted), await pictures.relic(LOOK, "gold", wanted)]).toEqual(["relic.png", "relic.png", null]);
    expect(taker.relic.mock.calls).toEqual([[LOOK, "toe", { width: 300, height: 200 }]]);
  });

  it("takes a weapon's the same way, and none of one with no model", async () => {
    const pictures = new KeptPictures(() => Promise.resolve(taker), "made to fit");
    expect([await pictures.weapon(LOOK, "ladle", wanted), await pictures.weapon(LOOK, "ladle", wanted), await pictures.weapon(LOOK, "bare hands", wanted)]).toEqual(["weapon.png", "weapon.png", null]);
    expect(taker.weapon.mock.calls).toEqual([[LOOK, "ladle", { width: 300, height: 200 }]]);
  });

  it("has none of a fighter with no figure, nor where none can be taken, and goes on with the next", async () => {
    expect(await new KeptPictures(() => Promise.resolve(taker)).fighter(LOOK, { recruitId: "ghost" }, false, wanted)).toBeNull();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await new KeptPictures(() => Promise.reject(new Error("no WebGL"))).fighter(LOOK, { recruitId: "rioter" }, false, wanted)).toBeNull();
    taker.fighter.mockRejectedValueOnce(new Error("no such model"));
    const pictures = new KeptPictures(() => Promise.resolve(taker));
    expect(await Promise.all([pictures.fighter(APART, { recruitId: "rioter" }, false, wanted), pictures.fighter(APART, { recruitId: "hag" }, false, wanted)])).toEqual([null, "fighter.png"]);
  });

  it("has a fighter stand there to be turned round, drawn as their picture is, and what draws them kept until they leave", async () => {
    const onto = document.createElement("canvas");
    const size = { width: 300, height: 200 };
    for (const [fit, room] of [["one for all", null], ["made to fit", size]] as const) {
      vi.clearAllMocks();
      const pictures = new KeptPictures(() => Promise.resolve(taker), fit);
      const table = await pictures.turntable(LOOK, { recruitId: "rioter" }, true);
      await table?.draw(40, onto, size);
      expect(taker.turned.mock.calls).toEqual([[LOOK, { recruitId: "rioter" }, true, 40, onto, room]]);
      await pictures.fighter(LOOK, { recruitId: "rioter" }, false, wanted);
      expect(taker.rest).not.toHaveBeenCalled();
      table?.leave();
      await expect.poll(() => taker.rest).toHaveBeenCalledOnce();
    }
    expect(await new KeptPictures(() => Promise.resolve(taker)).turntable(LOOK, { recruitId: "ghost" }, false)).toBeNull();
  });

  it("puts away what takes them once no more are wanted, and not between two", async () => {
    const pictures = new KeptPictures(() => Promise.resolve(taker));
    const first = pictures.fighter(APART, { recruitId: "rioter" }, false, wanted);
    const second = pictures.fighter(APART, { recruitId: "hag" }, false, wanted);
    await first;
    expect(taker.rest).not.toHaveBeenCalled();
    await second;
    await expect.poll(() => taker.rest.mock.calls.length).toBe(1);
  });
});

describe("pictures kept between visits", () => {
  const visit = (store: PictureStore, load = () => Promise.resolve(taker)) => new KeptPictures(load, "made to fit", store);

  it("are taken on the first visit alone, and load nothing on the next", async () => {
    const store = storeOf();
    const before = visit(store);
    expect([await before.fighter(LOOK, { recruitId: "rioter" }, false, wanted), await before.relic(LOOK, "toe", wanted)]).toEqual(["fighter.png", "relic.png"]);
    const load = vi.fn(() => Promise.resolve(taker));
    const after = visit(store, load);
    expect([await after.fighter(LOOK, { recruitId: "rioter" }, false, wanted), await after.relic(LOOK, "toe", wanted)]).toEqual(["fighter.png", "relic.png"]);
    expect(load).not.toHaveBeenCalled();
  });

  it("are there at once, whatever has still to be taken before them", async () => {
    const store = storeOf();
    await visit(store).fighter(APART, { recruitId: "hag" }, false, wanted);
    const pictures = visit(store, () => new Promise(() => undefined));
    void pictures.fighter(APART, { recruitId: "rioter" }, false, wanted);
    expect(await pictures.fighter(APART, { recruitId: "hag" }, false, wanted)).toBe("fighter.png");
  });

  it("are taken anew of whoever looks otherwise since, is wounded, or has a place of another size or on a sharper screen", async () => {
    const store = storeOf();
    const take = (look = LOOK, wounded = false, place = wanted) => visit(store).fighter(look, { recruitId: "rioter" }, wounded, place);
    const timesTaken = () => taker.fighter.mock.calls.length;
    await take();
    await take({ ...LOOK, figureOf: () => ({ ...WOMAN, held: [] }) });
    expect(timesTaken()).toBe(2);
    await take(LOOK, true);
    expect(timesTaken()).toBe(3);
    await take(LOOK, false, place(() => true, 150, 100));
    expect(timesTaken()).toBe(4);
    vi.stubGlobal("devicePixelRatio", 2);
    await take();
    vi.unstubAllGlobals();
    expect(timesTaken()).toBe(5);
    await take();
    expect(timesTaken()).toBe(5);
  });

  it("are none that couldn't be taken", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const store = storeOf();
    taker.fighter.mockRejectedValueOnce(new Error("no such model"));
    expect(await visit(store).fighter(LOOK, { recruitId: "rioter" }, false, wanted)).toBeNull();
    expect(store.keep).not.toHaveBeenCalled();
    expect(await visit(store).fighter(LOOK, { recruitId: "rioter" }, false, wanted)).toBe("fighter.png");
  });
});
