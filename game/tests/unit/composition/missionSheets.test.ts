import { describe, expect, it } from "vitest";
import { missionSheets } from "../../../src/composition/missionSheets";
import { DRAWN_ID, PIXEL_SIZES, pixelStyleId } from "../../../src/composition/pixelSizes";
import { PixelSheets } from "../../../src/presentation/dom/board/pixelSheets";

describe("the missions' sheets in each look of the game", () => {
  it("are pixel art wherever the picture behind them is made of squares, and follow the look the player changes to", () => {
    const look = { chosen: { id: "3d" }, onChange: () => undefined };
    const drawing = missionSheets(look as never, {} as never);
    const inPixels = ["3d", ...PIXEL_SIZES.map(pixelStyleId), DRAWN_ID].filter((id) => {
      look.chosen = { id };
      return drawing() instanceof PixelSheets;
    });
    expect(inPixels).toEqual([...PIXEL_SIZES.map(pixelStyleId), DRAWN_ID]);
  });
});
