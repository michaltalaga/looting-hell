import { describe, expect, it } from "vitest";
import { FrameRateMeter } from "../../../../src/presentation/battle/frameRate";

/** A frame time that adds up to exactly half a second in 32 frames. */
const AT_64 = 1 / 64;

describe("the frame rate meter", () => {
  it("says nothing until it has counted frames for half a second, then gives frames a second and each frame's time", () => {
    const meter = new FrameRateMeter();
    for (let frame = 0; frame < 31; frame++) expect(meter.tick(AT_64)).toBeNull();
    const reading = meter.tick(AT_64);
    expect(reading?.perSecond).toBeCloseTo(64);
    expect(reading?.frameMs).toBeCloseTo(1000 / 64);
  });

  it("starts each reading afresh, so a slow spell shows at once", () => {
    const meter = new FrameRateMeter();
    for (let frame = 0; frame < 32; frame++) meter.tick(AT_64);
    expect(meter.tick(0.25)).toBeNull();
    expect(meter.tick(0.25)?.perSecond).toBeCloseTo(4);
  });
});
