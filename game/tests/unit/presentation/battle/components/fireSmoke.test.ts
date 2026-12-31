import { describe, expect, it } from "vitest";
import { FireSmoke } from "../../../../../src/presentation/battle/components/fireSmoke";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { battleWith } from "./battleBearers";

const fireAt = (x: number) => ({ burns: { at: new Vector3(x, 1, 0), width: 0.6 } });

describe("the smoke and sparks over fires", () => {
  it("rise from what burns, both of them, and from nothing else", () => {
    const smoke = new FireSmoke();
    smoke.follow(battleWith({ fire: fireAt(5), lamp: { shines: { at: new Vector3(20, 2, 0), colour: "#ffcc66", reach: 6 } } }), 1);
    expect(smoke.puffs.some(({ heat }) => heat > 0)).toBe(true);
    expect(smoke.puffs.some(({ heat }) => heat === 0)).toBe(true);
    for (const { at } of smoke.puffs) {
      expect(at.y).toBeGreaterThanOrEqual(1);
      expect(Math.hypot(at.x - 5, at.z)).toBeLessThan(6);
    }
  });

  it("go on as time passes, and stand still when it doesn't", () => {
    const [smoke, battle] = [new FireSmoke(), battleWith({ fire: fireAt(5) })];
    smoke.follow(battle, 1);
    const before = smoke.puffs;
    smoke.follow(battle, 0);
    expect(smoke.puffs).toEqual(before);
    smoke.follow(battle, 0.1);
    expect(smoke.puffs).not.toEqual(before);
  });

  it("come only from the fires nearest to what the viewer looks at, where there are very many", () => {
    const smoke = new FireSmoke();
    const battle = battleWith(Object.fromEntries(Array.from({ length: 40 }, (_, index) => [`fire ${index}`, fireAt(index * 20)])));
    smoke.lookAt({ x: 400, z: 0 });
    smoke.follow(battle, 1);
    const from = new Set(smoke.puffs.map(({ at }) => Math.round(at.x / 20)));
    expect(from.has(20)).toBe(true);
    expect(from.size).toBeLessThan(12);
    expect([...from].every((fire) => Math.abs(fire - 20) < 6)).toBe(true);
  });
});
