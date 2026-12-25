import { describe, expect, it } from "vitest";
import { releaseLabel } from "../../../../src/application/title/gameRelease";

/** Midday, so it is the same day wherever the test runs. */
const CHANGED_AT = "2026-12-25T12:00:00Z";

describe("the release as the player reads it", () => {
  it("is its number and its day", () => {
    expect(releaseLabel({ version: "v0.1.9", changedAt: CHANGED_AT })).toBe("v0.1.9 · 25 Dec 2026");
  });

  it("is its day alone when its number isn't known", () => {
    expect(releaseLabel({ version: null, changedAt: CHANGED_AT })).toBe("25 Dec 2026");
  });
});
