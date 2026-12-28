import { describe, expect, it, vi } from "vitest";
import { CampStyles } from "../../../../src/presentation/camp/campStyles";
import { campStyles, LOOK, PICTURES, placeFor, settle, style, twoLooks } from "./campFixtures";

describe("the ways the camp can be drawn", () => {
  it("change with the game's look, for every screen at once", async () => {
    const look = twoLooks();
    const pictureNow = () => styles.settingFor("mob").pictures.weapon(LOOK, "ladle", placeFor());
    const styles = campStyles({ look });
    const changed = vi.fn();
    styles.listen(changed);
    expect(styles.settingFor("mob").look).toBe(LOOK);
    expect(await pictureNow()).toBe("ladle.png");
    look.choose("pixel");
    expect(changed).toHaveBeenCalledOnce();
    expect(styles.chosen.id).toBe("pixel");
    expect(await pictureNow()).toBe("pixels/ladle.png");
  });

  it("show the pictures of one card together, and no card waits for another", async () => {
    let come: (picture: string) => void = () => undefined;
    const late = new Promise<string>((resolve) => (come = resolve));
    const styles = new CampStyles([style("3d", { ...PICTURES, relic: () => late })], twoLooks());
    const shown: string[] = [];
    const card = styles.settingFor("mob").pictures;
    void card.weapon(LOOK, "ladle", placeFor()).then(() => shown.push("ladle"));
    void card.relic(LOOK, "toe", placeFor()).then(() => shown.push("toe"));
    void styles.settingFor("mob").pictures.weapon(LOOK, "mallet", placeFor()).then(() => shown.push("mallet"));
    await settle();
    expect(shown).toEqual(["mallet"]);
    come("toe.png");
    await settle();
    expect(shown).toEqual(["mallet", "ladle", "toe"]);
  });

  it("are one for each look: a look without one is a mistake", () => {
    const look = twoLooks();
    look.choose("pixel");
    expect(() => new CampStyles([style("3d")], look).chosen).toThrow(Error);
  });
});
