import { describe, expect, it } from "vitest";
import { WatchKept } from "../../../../src/application/battle/tactics/player/watchKept";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { StandardTacticalRules } from "../../../../src/rules/battle/tactics/standardTacticalRules";
import { boardOf, fighterOf } from "../../support/battleFixtures";

const knowledge = { space: new HexSpace(boardOf()), tactics: new StandardTacticalRules() };
const guard = fighterOf("x", "north", { at: { x: 5, z: 10 }, facing: { x: 0, z: 1 } });
const other = fighterOf("y", "north", { at: { x: 14, z: 10 }, facing: { x: 0, z: -1 } });

describe("the ground somebody keeps watch over", () => {
  it("stays the very same as long as they hardly move, and is another once they have", () => {
    const kept = new WatchKept();
    const first = kept.by([guard, other], {}, knowledge);
    expect(first.seen.length).toBeGreaterThan(0);
    expect(kept.by([guard, { ...other, at: { x: 14.01, z: 10 } }], {}, knowledge)).toBe(first);
    const turned = kept.by([guard, { ...other, facing: { x: 1, z: 0 } }], {}, knowledge);
    expect(turned).not.toBe(first);
    expect(turned.seen).not.toEqual(first.seen);
  });

  it("is less of it for whoever is noticed only from close up, and all of it again for anybody else", () => {
    const kept = new WatchKept();
    const all = ({ seen, heard }: ReturnType<WatchKept["by"]>) => [...seen, ...heard];
    const usual = all(kept.by([guard], {}, knowledge));
    const close = all(kept.by([guard], {}, knowledge, 0.5));
    expect(close.length).toBeGreaterThan(0);
    expect(close.length).toBeLessThan(usual.length / 2);
    expect(all(kept.by([guard], {}, knowledge))).toHaveLength(usual.length);
  });

  it("is looked at anew once a door has moved", () => {
    const kept = new WatchKept();
    const first = kept.by([guard], { openDoors: [] }, knowledge);
    expect(kept.by([guard], { openDoors: ["0-1"] }, knowledge)).not.toBe(first);
  });

  it("is that of all who are left, and none where nobody is", () => {
    const kept = new WatchKept();
    const both = kept.by([guard, other], {}, knowledge);
    const alone = kept.by([guard], {}, knowledge);
    expect(alone.seen.length).toBeLessThan(both.seen.length);
    expect(alone.seen.every((cell) => both.seen.includes(cell))).toBe(true);
    expect(kept.by([], {}, knowledge)).toEqual({ seen: [], heard: [] });
  });
});
