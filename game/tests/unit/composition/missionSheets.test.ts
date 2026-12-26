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
    expect(inPixels).toEqual(["pixel-2", "pixel-3", "pixel-4", "pixel-2-new", "drawn"]);
  });
});
