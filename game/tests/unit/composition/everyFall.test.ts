import { globSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FALLS } from "../../../src/presentation/battle/babylon/falls";
import { FALL_SECONDS } from "../../../src/presentation/battle/ending/endingTimeline";
import { MODELS, clipSeconds } from "../admin/gameFiles";

/** Where the models of whoever fights in a battle are. */
const FIGHTERS = ["trial/**/*.glb", "pixel-fighters/*.glb"];
/** Clips' times are kept as numbers a little off. */
const ROUNDING = 0.01;

describe("a battle's last fall", () => {
  it("is over, whoever falls, before the camera rests on them and the title comes", () => {
    const falls = globSync(FIGHTERS, { cwd: MODELS }).flatMap((model) => {
      const url = `/models/${model}`;
      return FALLS.flatMap((clip) => {
        const seconds = clipSeconds(url, clip);
        return seconds === null ? [] : [{ model, clip, seconds }];
      });
    });
    expect(falls.length).toBeGreaterThan(0);
    expect(falls.filter(({ seconds }) => seconds > FALL_SECONDS + ROUNDING)).toEqual([]);
  });
});
