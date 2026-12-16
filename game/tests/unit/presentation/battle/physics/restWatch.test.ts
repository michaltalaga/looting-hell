import { describe, expect, it } from "vitest";
import { RestWatch } from "../../../../../src/presentation/battle/babylon/physics/restWatch.ts";

const RULE = { stillSpeed: 0.2, stillFor: 0.5, calmAfter: 2, longest: 3 };

describe("RestWatch", () => {
  it("lets remains fly while they move, and puts them to rest once still long enough", () => {
    const watch = new RestWatch(RULE);
    expect(watch.check(0.25, 5)).toBe("fly");
    expect(watch.check(0.25, 0.1)).toBe("fly");
    expect(watch.check(0.25, 0.1)).toBe("rest");
  });

  it("starts counting stillness again when the remains move", () => {
    const watch = new RestWatch(RULE);
    watch.check(0.4, 0.1);
    expect(watch.check(0.2, 1)).toBe("fly");
    expect(watch.check(0.4, 0.1)).toBe("fly");
  });

  it("calms remains once, when they pass the calming age, and rests them at the longest flight", () => {
    const watch = new RestWatch(RULE);
    const states = Array.from({ length: 6 }, () => watch.check(0.5, 3));
    expect(states).toEqual(["fly", "fly", "fly", "calm", "fly", "rest"]);
  });

  it("counts from the start again after a restart", () => {
    const watch = new RestWatch(RULE);
    watch.check(2.9, 3);
    watch.restart();
    expect(watch.check(0.5, 3)).toBe("fly");
  });
});
