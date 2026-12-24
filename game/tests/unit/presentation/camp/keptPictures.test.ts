import { afterEach, describe, expect, it, vi } from "vitest";
import { KeptPictures } from "../../../../src/presentation/camp/keptPictures";
import { building, LOOK } from "./campFixtures";

const taker = { fighter: vi.fn(() => Promise.resolve("fighter.png")), building: vi.fn(() => Promise.resolve("building.png")) };

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("pictures of the camp", () => {
  it("loads what takes them only when the first is wanted, and takes each once", async () => {
    const load = vi.fn(() => Promise.resolve(taker));
    const pictures = new KeptPictures(load);
    expect(load).not.toHaveBeenCalled();
    expect(await pictures.fighter(LOOK, "rioter", false)).toBe("fighter.png");
    await pictures.fighter(LOOK, "rioter", false);
    // Another type drawn as the same figure needs no picture of its own.
    await pictures.fighter(LOOK, "looter", false);
    expect(taker.fighter).toHaveBeenCalledOnce();
    await pictures.fighter(LOOK, "rioter", true);
    expect(taker.fighter).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledOnce();
  });

  it("takes a building's picture again when it has grown", async () => {
    const pictures = new KeptPictures(() => Promise.resolve(taker));
    await pictures.building(LOOK, building("smithy", 1));
    await pictures.building(LOOK, building("smithy", 1));
    await pictures.building(LOOK, building("smithy", 2));
    expect(taker.building).toHaveBeenCalledTimes(2);
  });

  it("has none of a fighter with no figure, nor where none can be taken", async () => {
    expect(await new KeptPictures(() => Promise.resolve(taker)).fighter(LOOK, "ghost", false)).toBeNull();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await new KeptPictures(() => Promise.reject(new Error("no WebGL"))).fighter(LOOK, "rioter", false)).toBeNull();
  });
});
