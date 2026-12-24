import { describe, expect, it, vi } from "vitest";
import { CampStyles } from "../../../../src/presentation/camp/campStyles";
import { LOOK, PICTURES, PIXEL_PICTURES, style } from "./campFixtures";

const OFFERED = [style("3d"), style("pixel", PIXEL_PICTURES)];
const opened = (asked: string | null, last: string | null) => new CampStyles(OFFERED, { asked, last, remember: () => undefined }).chosen.id;

describe("the ways the camp can be drawn", () => {
  it("start with the one asked for, else the one last chosen, else the first", () => {
    expect([opened("pixel", "3d"), opened("woodcut", "pixel"), opened(null, "woodcut"), opened(null, null)]).toEqual(["pixel", "pixel", "3d", "3d"]);
  });

  it("change for every screen at once, and remember the choice; one that isn't offered changes nothing", () => {
    const remember = vi.fn();
    const styles = new CampStyles(OFFERED, { asked: null, last: null, remember });
    expect(styles.settingFor("mob")).toEqual({ look: LOOK, pictures: PICTURES });
    styles.choose("woodcut");
    expect([styles.chosen.id, remember.mock.calls]).toEqual(["3d", []]);
    styles.choose("pixel");
    expect(remember.mock.calls).toEqual([["pixel"]]);
    expect(styles.settingFor("mob").pictures).toBe(PIXEL_PICTURES);
  });
});
