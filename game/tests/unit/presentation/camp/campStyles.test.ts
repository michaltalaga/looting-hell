import { describe, expect, it, vi } from "vitest";
import { CampStyles } from "../../../../src/presentation/camp/campStyles";
import { campStyles, LOOK, PICTURES, PIXEL_PICTURES, style, twoLooks } from "./campFixtures";

describe("the ways the camp can be drawn", () => {
  it("change with the game's look, for every screen at once", () => {
    const look = twoLooks();
    const styles = campStyles({ look });
    const changed = vi.fn();
    styles.listen(changed);
    expect(styles.settingFor("mob")).toEqual({ look: LOOK, pictures: PICTURES });
    look.choose("pixel");
    expect(changed).toHaveBeenCalledOnce();
    expect(styles.chosen.id).toBe("pixel");
    expect(styles.settingFor("mob").pictures).toBe(PIXEL_PICTURES);
  });

  it("are one for each look: a look without one is a mistake", () => {
    const look = twoLooks();
    look.choose("pixel");
    expect(() => new CampStyles([style("3d")], look).chosen).toThrow(Error);
  });
});
