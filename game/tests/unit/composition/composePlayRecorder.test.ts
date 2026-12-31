import { describe, expect, it } from "vitest";
import { composeOptions } from "../../../src/composition/composeOptions";
import { canBeRecorded } from "../../../src/composition/composePlayRecorder";

const browser = (at: string, is: Partial<Navigator> = {}) => ({ location: { hostname: at }, navigator: { webdriver: false, userAgent: "Chrome", ...is } }) as unknown as Window;
const NOTHING_KEPT = { read: () => null, write: () => undefined };

describe("who may be recorded", () => {
  it("is whoever plays on the site, neither a program nor whoever is making the game", () => {
    expect(canBeRecorded(browser("lootinghell.com"))).toBe(true);
    expect(canBeRecorded(browser("lootinghell.com", { webdriver: true }))).toBe(false);
    expect(canBeRecorded(browser("lootinghell.com", { userAgent: "HeadlessChrome" }))).toBe(false);
    expect(canBeRecorded(browser("localhost"))).toBe(false);
  });

  it("isn't until they say so, and has the option only where they can be", () => {
    expect(composeOptions(NOTHING_KEPT, "", true).recording?.chosen.id).toBe("off");
    expect(composeOptions(NOTHING_KEPT).recording).toBeUndefined();
  });
});
