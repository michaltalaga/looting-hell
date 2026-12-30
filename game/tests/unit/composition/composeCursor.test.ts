// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { CURSOR_SIZES, USUAL_CURSOR_SIZE } from "../../../src/application/options/cursorSize";
import { composeCursor, cursorOf } from "../../../src/composition/composeCursor";
import { composeOptions } from "../../../src/composition/composeOptions";
import type { DrawnLook } from "../../../src/composition/gameLooks";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const WARBANDS = LOOTING_HELL.warbandTypes.map(({ id }) => id);
const worn = () => document.documentElement.style.getPropertyValue("--cursor");

describe("a warband's cursor", () => {
  it.each(WARBANDS)("can be had in every size, painted and in pixel art, lit over what can be clicked, a hand over things and two shapes to attack with: %s", async (warband) => {
    const { painted, inPixels } = await cursorOf(warband);
    for (const { pixels } of CURSOR_SIZES) {
      for (const drawing of [painted, inPixels]) {
        const looks = drawing.at(pixels);
        const { plain, hand, strike, shoot } = looks;
        for (const { width, height } of Object.values(looks)) expect(Math.max(width, height)).toBeCloseTo(pixels);
        expect(new Set(Object.values(looks).map(({ image }) => image)).size).toBe(Object.keys(looks).length);
        // It points with its upper left corner, as every arrow does, and so does what one strikes with.
        for (const { tip } of [plain, strike]) expect(Math.max(tip.x, tip.y)).toBeLessThan(pixels / 8);
        // A hand does with the end of a finger.
        expect(hand.tip.y).toBeLessThan(pixels / 6);
        // What one aims with does with its middle.
        expect([shoot.tip.x / shoot.width, shoot.tip.y / shoot.height]).toEqual([expect.closeTo(0.5, 1), expect.closeTo(0.5, 1)]);
      }
    }
  });
});

describe("the cursor of a page", () => {
  it("is in the look and the size the player has chosen, and changes with them", async () => {
    const options = composeOptions({ read: () => null, write: () => undefined });
    await composeCursor(document, options)(WARBANDS[0]!);
    const { painted, inPixels } = await cursorOf(WARBANDS[0]!);
    const expectWorn = (drawing: typeof painted, pixels: number) => expect(worn()).toContain(drawing.at(pixels).plain.image);
    const ofLook = ({ manner }: Pick<DrawnLook, "manner">) => (manner === "pixel art" ? inPixels : painted);
    expectWorn(ofLook(GAME_LOOKS[0]), USUAL_CURSOR_SIZE.pixels);
    for (const { id, manner } of GAME_LOOKS) {
      options.look.choose(id);
      expectWorn(ofLook({ manner }), USUAL_CURSOR_SIZE.pixels);
    }
    options.look.choose(GAME_LOOKS[0]!.id);
    for (const { id, pixels } of CURSOR_SIZES) {
      options.cursorSize.choose(id);
      expectWorn(ofLook(GAME_LOOKS[0]), pixels);
    }
  });
});
