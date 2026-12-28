// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { CURSOR_SIZES, USUAL_CURSOR_SIZE } from "../../../src/application/options/cursorSize";
import { composeCursor, cursorOf } from "../../../src/composition/composeCursor";
import { composeOptions } from "../../../src/composition/composeOptions";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const WARBANDS = LOOTING_HELL.warbandTypes.map(({ id }) => id);
const worn = () => document.documentElement.style.getPropertyValue("--cursor");

describe("a warband's cursor", () => {
  it.each(WARBANDS)("can be had in every size, painted and in pixel art, lit over what can be clicked and a hand over things: %s", async (warband) => {
    const { painted, inPixels } = await cursorOf(warband);
    for (const { pixels } of CURSOR_SIZES) {
      for (const drawing of [painted, inPixels]) {
        const { plain, lit, hand } = drawing.at(pixels);
        for (const { width, height } of [plain, lit, hand]) expect(Math.max(width, height)).toBeCloseTo(pixels);
        expect(new Set([plain.image, lit.image, hand.image]).size).toBe(3);
        // It points with its upper left corner, as every arrow does.
        expect(Math.max(plain.tip.x, plain.tip.y)).toBeLessThan(pixels / 8);
        // A hand does with the end of a finger.
        expect(hand.tip.y).toBeLessThan(pixels / 6);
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
    expectWorn(painted, USUAL_CURSOR_SIZE.pixels);
    for (const { id, manner } of GAME_LOOKS) {
      options.look.choose(id);
      expectWorn(manner === "pixel art" ? inPixels : painted, USUAL_CURSOR_SIZE.pixels);
    }
    for (const { id, pixels } of CURSOR_SIZES) {
      options.cursorSize.choose(id);
      expectWorn(painted, pixels);
    }
  });
});
