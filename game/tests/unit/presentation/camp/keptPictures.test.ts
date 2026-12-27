import { afterEach, describe, expect, it, vi } from "vitest";
import { KeptPictures } from "../../../../src/presentation/camp/keptPictures";
import type { PictureTaker } from "../../../../src/presentation/camp/keptPictures";
import { LOOK, whoIsIn, WOMAN } from "./campFixtures";

const taker = { fighter: vi.fn<PictureTaker["fighter"]>(() => Promise.resolve("fighter.png")), relic: vi.fn<PictureTaker["relic"]>(() => Promise.resolve("relic.png")), rest: vi.fn<PictureTaker["rest"]>() };
/** A place on the page, laid out at a size and wanted for as long as it is said to be. */
const place = (isWanted: () => boolean, width = 300, height = 200) => ({ isWanted, laidOut: () => Promise.resolve({ width, height }) });
const wanted = place(() => true);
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

  it("has none of a fighter with no figure, nor where none can be taken, and goes on with the next", async () => {
    expect(await new KeptPictures(() => Promise.resolve(taker)).fighter(LOOK, { recruitId: "ghost" }, false, wanted)).toBeNull();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await new KeptPictures(() => Promise.reject(new Error("no WebGL"))).fighter(LOOK, { recruitId: "rioter" }, false, wanted)).toBeNull();
    taker.fighter.mockRejectedValueOnce(new Error("no such model"));
    const pictures = new KeptPictures(() => Promise.resolve(taker));
    expect(await Promise.all([pictures.fighter(APART, { recruitId: "rioter" }, false, wanted), pictures.fighter(APART, { recruitId: "hag" }, false, wanted)])).toEqual([null, "fighter.png"]);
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
