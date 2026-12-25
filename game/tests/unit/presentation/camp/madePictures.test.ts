import { afterEach, describe, expect, it, vi } from "vitest";
import { MadePictures } from "../../../../src/presentation/camp/madePictures";
import { LOOK, WOMAN } from "./campFixtures";

const room = { isWanted: () => true, laidOut: () => Promise.resolve({ width: 100, height: 100 }) };
const live = { fighter: vi.fn(() => Promise.resolve("live fighter")) };
const pictures = new MadePictures(new Map([["/figure", "whole.webp"], ["/figure-wounded", "wounded.webp"]]), live);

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

  it("has what wasn't made taken live", async () => {
    const other = { ...LOOK, figureOf: () => ({ ...WOMAN, body: "/other.glb" }) };
    expect(await pictures.fighter(other, { recruitId: "rioter" }, false, room)).toBe("live fighter");
    expect(live.fighter).toHaveBeenCalledWith(other, { recruitId: "rioter" }, false, room);
    // Whoever takes them live knows what to show for one with no figure.
    await pictures.fighter(LOOK, { recruitId: "ghost" }, false, room);
    expect(live.fighter).toHaveBeenCalledWith(LOOK, { recruitId: "ghost" }, false, room);
  });
});
