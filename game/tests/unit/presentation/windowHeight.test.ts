import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(import.meta.dirname, "../../../src");

describe("the height of the window", () => {
  // On a phone `vh` counts the strip under the browser's address bar too, so a screen as tall as that has its foot out of sight, and to reach it the whole page scrolls, top menu and all. No browser test shows it: a browser driven by a program has no such bar.
  it("is what is in sight of it (dvh), wherever a style goes by it", () => {
    const styles = globSync("**/*.css", { cwd: SRC });
    expect(styles.length).toBeGreaterThan(0);
    expect(styles.filter((file) => /\d(vh|lvh)\b/.test(readFileSync(resolve(SRC, file), "utf8")))).toEqual([]);
  });
});
