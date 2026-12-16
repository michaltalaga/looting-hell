import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../../../../src/infrastructure/random/seededRandom.ts";
import { benchFighters } from "../../../../../src/presentation/battle/babylon/physics/bench/benchFighters.ts";
import { bakedModel, physicsScene } from "./physicsWorld.ts";

describe("benchFighters", () => {
  it("stands the fighters apart in a crowd, each playing a clip the body has, in skin and eyes and some clothes", async () => {
    const model = await bakedModel(await physicsScene());
    const fighters = benchFighters(new SeededRandom(3), model, 30);
    expect(new Set(fighters.map((fighter) => fighter.id)).size).toBe(30);
    const names = (fighter: (typeof fighters)[number]) => fighter.wears.map((wear) => model.body.parts[wear.part]!.name);
    for (const fighter of fighters) {
      expect(model.clips.has(fighter.clip)).toBe(true);
      expect(names(fighter)).toEqual(expect.arrayContaining(["body", "head", "eyes", "shirt", "trousers", "boots"]));
      expect(names(fighter)).not.toContain("stump");
      for (const other of fighters) if (other !== fighter) expect(Math.hypot(other.x - fighter.x, other.z - fighter.z)).toBeGreaterThan(0.5);
    }
  }, 60_000);

  it("dresses the same crowd for the same seed", async () => {
    const model = await bakedModel(await physicsScene());
    expect(benchFighters(new SeededRandom(9), model, 5)).toEqual(benchFighters(new SeededRandom(9), model, 5));
  }, 60_000);
});
