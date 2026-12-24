import { afterEach, describe, expect, it, vi } from "vitest";
import { MadePictures } from "../../../../src/presentation/camp/madePictures";
import { building, LOOK } from "./campFixtures";

const room = { isWanted: () => true, laidOut: () => Promise.resolve({ width: 100, height: 100 }) };
const live = { fighter: vi.fn(() => Promise.resolve("live fighter")), building: vi.fn(() => Promise.resolve("live building")) };
const pictures = new MadePictures(new Map([["/figure", "whole.webp"], ["/figure-wounded", "wounded.webp"], ["/smithy-1", "smithy.webp"], ["/empty", "plot.webp"]]), live);

afterEach(() => {
  vi.clearAllMocks();
});

describe("the camp's pictures made ahead", () => {
  it("shows each thing as it stands, with nothing taken live", async () => {
    expect(await pictures.fighter(LOOK, "rioter", false, room)).toBe("whole.webp");
    expect(await pictures.fighter(LOOK, "rioter", true, room)).toBe("wounded.webp");
    expect(await pictures.building(LOOK, building("smithy", 1), room)).toBe("smithy.webp");
    expect(await pictures.building(LOOK, building("smithy", 0), room)).toBe("plot.webp");
    expect(live.fighter).not.toHaveBeenCalled();
    expect(live.building).not.toHaveBeenCalled();
  });

  it("has what wasn't made taken live", async () => {
    expect(await pictures.building(LOOK, building("smithy", 2), room)).toBe("live building");
    expect(live.building).toHaveBeenCalledWith(LOOK, building("smithy", 2), room);
    // Whoever takes them live knows what to show for one with no figure.
    await pictures.fighter(LOOK, "ghost", false, room);
    expect(live.fighter).toHaveBeenCalledWith(LOOK, "ghost", false, room);
  });
});
