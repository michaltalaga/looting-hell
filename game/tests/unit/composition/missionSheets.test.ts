// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { GAME_LOOKS } from "../../../src/composition/gameLooks";
import { missionSheets } from "../../../src/composition/missionSheets";
import { PixelSheets } from "../../../src/presentation/dom/board/pixelSheets";

describe("the missions' sheets in each look of the game", () => {
  it("are pixel art wherever the picture behind them is made of squares, and follow the look the player changes to", () => {
    const look = { chosen: { id: "3d" }, onChange: () => undefined };
    const drawing = missionSheets(look as never, {} as never);
    const inPixels = GAME_LOOKS.map(({ id }) => id).filter((id) => {
      look.chosen = { id };
      return drawing() instanceof PixelSheets;
    });
    expect(inPixels).toEqual(["pixel-2", "pixel-3", "drawn"]);
  });

  it("tell their styles how large a pixel is in every look that draws them in pixels, pixel art or not", () => {
    for (const { id, ...drawn } of GAME_LOOKS) {
      const sheet = document.createElement("article");
      missionSheets({ chosen: { id }, onChange: () => undefined } as never, {} as never)().mark(sheet);
      expect(sheet.style.getPropertyValue("--pixel"), id).toBe(drawn.manner === "3d" ? "" : `${drawn.squares}px`);
    }
  });
});
