import { afterEach, describe, expect, it, vi } from "vitest";
import { KeptPictures } from "../../../../src/presentation/camp/keptPictures";
import type { PictureTaker } from "../../../../src/presentation/camp/keptPictures";
import { building, LOOK } from "./campFixtures";

const taker = { fighter: vi.fn<PictureTaker["fighter"]>(() => Promise.resolve("fighter.png")), building: vi.fn<PictureTaker["building"]>(() => Promise.resolve("building.png")) };
/** A place on the page, laid out at a size and wanted for as long as it is said to be. */
const place = (isWanted: () => boolean, width = 300, height = 200) => ({ isWanted, laidOut: () => Promise.resolve({ width, height }) });
const wanted = place(() => true);

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("pictures of the camp", () => {
  it("loads what takes them only when the first is wanted, and takes each once", async () => {
    const load = vi.fn(() => Promise.resolve(taker));
    const pictures = new KeptPictures(load);
    expect(load).not.toHaveBeenCalled();
    expect(await pictures.fighter(LOOK, "rioter", false, wanted)).toBe("fighter.png");
    await pictures.fighter(LOOK, "rioter", false, wanted);
    // Another type drawn as the same figure needs no picture of its own.
    await pictures.fighter(LOOK, "looter", false, wanted);
    expect(taker.fighter).toHaveBeenCalledOnce();
    await pictures.fighter(LOOK, "rioter", true, wanted);
    expect(taker.fighter).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledOnce();
  });

  it("takes a building's picture again when it has grown", async () => {
    const pictures = new KeptPictures(() => Promise.resolve(taker));
    await pictures.building(LOOK, building("smithy", 1), wanted);
    await pictures.building(LOOK, building("smithy", 1), wanted);
    await pictures.building(LOOK, building("smithy", 2), wanted);
    expect(taker.building).toHaveBeenCalledTimes(2);
  });

  it("takes one at a time, and leaves out those nobody waits for any more until they are asked for again", async () => {
    const taken: ((url: string) => void)[] = [];
    const slow = { ...taker, building: () => new Promise<string>((resolve) => taken.push(resolve)) };
    const pictures = new KeptPictures(() => Promise.resolve(slow));
    let inCamp = true;
    const whileInCamp = place(() => inCamp);
    const [first, second, third] = [pictures.building(LOOK, building("smithy", 1), whileInCamp), pictures.building(LOOK, building("healer", 1), whileInCamp), pictures.building(LOOK, building("smithy", 2), whileInCamp)];
    // Asked for by two, a picture is taken while either still waits.
    void pictures.building(LOOK, building("smithy", 2), wanted);
    await vi.waitFor(() => expect(taken).toHaveLength(1));
    inCamp = false;
    taken[0]?.("first.png");
    expect(await first).toBe("first.png");
    expect(await second).toBeNull();
    await vi.waitFor(() => expect(taken).toHaveLength(2));
    taken[1]?.("third.png");
    expect(await third).toBe("third.png");

    const again = pictures.building(LOOK, building("healer", 1), wanted);
    await vi.waitFor(() => expect(taken).toHaveLength(3));
    taken[2]?.("second.png");
    expect(await again).toBe("second.png");
  });

  it("loads nothing for a picture nobody waits for, and takes none when they left while it loaded", async () => {
    const load = vi.fn(() => Promise.resolve(taker));
    expect(await new KeptPictures(load).fighter(LOOK, "rioter", false, place(() => false))).toBeNull();
    expect(load).not.toHaveBeenCalled();
    const leftMeanwhile = place(() => load.mock.calls.length === 0);
    expect(await new KeptPictures(load).fighter(LOOK, "rioter", false, leftMeanwhile)).toBeNull();
    expect(load).toHaveBeenCalledOnce();
    expect(taker.fighter).not.toHaveBeenCalled();
  });

  it("takes one picture for every place, unless each is made to fit places of one size", async () => {
    const small = place(() => true, 150, 100);
    const forAll = new KeptPictures(() => Promise.resolve(taker));
    await forAll.building(LOOK, building("smithy", 1), wanted);
    await forAll.building(LOOK, building("smithy", 1), small);
    expect(taker.building.mock.calls).toEqual([[LOOK, building("smithy", 1), null]]);
    taker.building.mockClear();
    const toFit = new KeptPictures(() => Promise.resolve(taker), "made to fit");
    await toFit.building(LOOK, building("smithy", 1), wanted);
    await toFit.building(LOOK, building("smithy", 1), wanted);
    await toFit.building(LOOK, building("smithy", 1), small);
    expect(taker.building.mock.calls).toEqual([[LOOK, building("smithy", 1), { width: 300, height: 200 }], [LOOK, building("smithy", 1), { width: 150, height: 100 }]]);
  });

  it("has none of a fighter with no figure, nor where none can be taken, and goes on with the next", async () => {
    expect(await new KeptPictures(() => Promise.resolve(taker)).fighter(LOOK, "ghost", false, wanted)).toBeNull();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await new KeptPictures(() => Promise.reject(new Error("no WebGL"))).fighter(LOOK, "rioter", false, wanted)).toBeNull();
    taker.fighter.mockRejectedValueOnce(new Error("no such model"));
    const pictures = new KeptPictures(() => Promise.resolve(taker));
    expect(await Promise.all([pictures.fighter(LOOK, "rioter", false, wanted), pictures.building(LOOK, building("smithy", 1), wanted)])).toEqual([null, "building.png"]);
  });
});
