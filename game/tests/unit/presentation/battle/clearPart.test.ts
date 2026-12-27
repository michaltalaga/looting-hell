import { describe, expect, it } from "vitest";
import { clearPart } from "../../../../src/presentation/battle/clearPart";

const WHOLE = { left: 0, top: 0, right: 960, bottom: 540 };
const BAR = { left: 0, top: 0, right: 960, bottom: 65 };
const AT_THE_SIDE = { left: 10, top: 62, right: 282, bottom: 456 };
const ALONG_THE_FOOT = { left: 0, top: 440, right: 1500, bottom: 540 };

describe("the part of the board nothing lies over", () => {
  it("is all of it while nothing does", () => {
    expect(clearPart(WHOLE, [])).toEqual(WHOLE);
  });

  it("is what is left beside a bar, a panel at the side and one along the foot", () => {
    expect(clearPart(WHOLE, [BAR])).toEqual({ ...WHOLE, top: 65 });
    expect(clearPart(WHOLE, [BAR, AT_THE_SIDE])).toEqual({ ...WHOLE, top: 65, left: 282 });
    expect(clearPart(WHOLE, [BAR, ALONG_THE_FOOT])).toEqual({ ...WHOLE, top: 65, bottom: 440 });
  });

  it("gives up nothing for what lies over a strip already given up", () => {
    const left = clearPart(WHOLE, [AT_THE_SIDE]);
    expect(clearPart(left, [{ left: 20, top: 300, right: 200, bottom: 400 }])).toEqual(left);
  });
});
