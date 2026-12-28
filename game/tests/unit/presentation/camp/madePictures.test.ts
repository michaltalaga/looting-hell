import { afterEach, describe, expect, it, vi } from "vitest";
import { MadePictures } from "../../../../src/presentation/camp/madePictures";
import { LOOK, WOMAN } from "./campFixtures";

const room = { isWanted: () => true, laidOut: () => Promise.resolve({ width: 100, height: 100 }), sharpness: () => 1 };
const live = { fighter: vi.fn(() => Promise.resolve("live fighter")), turntable: vi.fn(() => Promise.resolve(null)), relic: vi.fn(() => Promise.resolve("live relic")), weapon: vi.fn(() => Promise.resolve("live weapon")) };
const pictures = new MadePictures(new Map([["/figure", "whole.webp"], ["/figure-wounded", "wounded.webp"], ["/toe", "toe.webp"], ["/ladle", "ladle.webp"]]), live);

afterEach(() => {
  vi.clearAllMocks();
});

describe("the camp's pictures made ahead", () => {
  it("shows a fighter whole or wounded, with nothing taken live", async () => {
    expect(await pictures.fighter(LOOK, { recruitId: "rioter" }, false, room)).toBe("whole.webp");
    expect(await pictures.fighter(LOOK, { recruitId: "rioter" }, true, room)).toBe("wounded.webp");
    expect(live.fighter).not.toHaveBeenCalled();
  });

  it("shows the lasting injuries that a fighter's figure has", async () => {
    const hurt = { ...LOOK, figureOf: () => ({ ...WOMAN, injuries: ["lost-eye"] }) };
    const made = new MadePictures(new Map([["/figure", "whole.webp"], ["/figure-lost-eye", "one eye.webp"], ["/figure-lost-eye-wounded", "one eye, wounded.webp"]]), live);
    expect(await made.fighter(hurt, { recruitId: "rioter", lastingInjuries: ["lost-eye"] }, false, room)).toBe("one eye.webp");
    expect(await made.fighter(hurt, { recruitId: "rioter", lastingInjuries: ["lost-eye"] }, true, room)).toBe("one eye, wounded.webp");
  });

  it("has whoever is to be turned round drawn live, as nobody is made ahead from every side", async () => {
    await pictures.turntable(LOOK, { recruitId: "rioter" }, true);
    expect(live.turntable).toHaveBeenCalledWith(LOOK, { recruitId: "rioter" }, true);
  });

  it("has what wasn't made taken live", async () => {
    const other = { ...LOOK, figureOf: () => ({ ...WOMAN, body: "/other.glb" }) };
    expect(await pictures.fighter(other, { recruitId: "rioter" }, false, room)).toBe("live fighter");
    expect(live.fighter).toHaveBeenCalledWith(other, { recruitId: "rioter" }, false, room);
    // Whoever takes them live knows what to show for one with no figure.
    await pictures.fighter(LOOK, { recruitId: "ghost" }, false, room);
    expect(live.fighter).toHaveBeenCalledWith(LOOK, { recruitId: "ghost" }, false, room);
  });

  it("shows a relic and a weapon the same way: as it was made, or taken live", async () => {
    expect([await pictures.relic(LOOK, "toe", room), await pictures.weapon(LOOK, "ladle", room)]).toEqual(["toe.webp", "ladle.webp"]);
    expect(live.relic).not.toHaveBeenCalled();
    expect(live.weapon).not.toHaveBeenCalled();
    expect([await pictures.relic(LOOK, "page", room), await pictures.weapon(LOOK, "pan", room)]).toEqual(["live relic", "live weapon"]);
  });
});
