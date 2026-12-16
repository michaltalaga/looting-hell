import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../../../../src/infrastructure/random/seededRandom.ts";
import type { BattleEffects, EffectsStats, Push } from "../../../../../src/presentation/battle/babylon/physics/battleEffects.ts";
import { BlastBench } from "../../../../../src/presentation/battle/babylon/physics/bench/blastBench.ts";
import type { Spot } from "../../../../../src/presentation/battle/babylon/physics/bench/blastPlan.ts";
import type { StandingFighter } from "../../../../../src/presentation/battle/babylon/physics/bench/standInCrowd.ts";

const RULE = { tearRadius: 1, throwRadius: 4, mostTorn: 1, mostThrown: 5, speed: 10, lift: 0.5 };

class FakeEffects implements BattleEffects {
  readonly calls: string[] = [];
  stats: () => EffectsStats = () => ({ flyingRagdolls: 2, flyingPieces: 12, lying: 3, bodies: 36, physicsMs: 1, poseMs: 0.5 });
  prepare(): void {}
  throwFighter(id: string, _push: Push): boolean {
    this.calls.push(`throw ${id}`);
    return true;
  }
  tearApart(id: string, _push: Push): boolean {
    this.calls.push(`tear ${id}`);
    return true;
  }
  dispose(): void {}
}

function standing(id: string, x: number, z: number): StandingFighter {
  return { id, x, z, facing: 0, clip: "idle", offset: 0, wears: [] };
}

function setUp(fighters: StandingFighter[]) {
  const effects = new FakeEffects();
  const blasts: Spot[] = [];
  const bench = new BlastBench({ fighters: () => fighters }, effects, { at: (spot) => blasts.push(spot) }, new SeededRandom(5), RULE);
  return { effects, blasts, bench };
}

describe("BlastBench", () => {
  it("shows a bomb where it falls, tears apart the nearest and throws the rest within reach", () => {
    const { effects, blasts, bench } = setUp([standing("near", 0.5, 0), standing("mid", 2, 0), standing("far", 9, 0)]);
    bench.bomb({ x: 0, z: 0 });
    expect(blasts).toEqual([{ x: 0, z: 0 }]);
    expect(effects.calls).toEqual(["tear near", "throw mid"]);
  });

  it("drops a bomb on a standing fighter, or on the middle when nobody stands", () => {
    const { blasts, bench } = setUp([standing("only", 3, 4)]);
    bench.bombAnywhere();
    expect(blasts).toEqual([{ x: 3, z: 4 }]);
    const empty = setUp([]);
    empty.bench.bombAnywhere();
    expect(empty.blasts).toEqual([{ x: 0, z: 0 }]);
  });

  it("drops five bombs in a carpet bombing", () => {
    const { blasts, bench } = setUp([standing("a", 0, 0), standing("b", 5, 5)]);
    bench.carpetBomb();
    expect(blasts).toHaveLength(5);
  });

  it("reads the effects' tallies now, and their costs over the last frames", () => {
    const { effects, bench } = setUp([standing("a", 0, 0)]);
    bench.frame(16);
    effects.stats = () => ({ flyingRagdolls: 1, flyingPieces: 0, lying: 4, bodies: 12, physicsMs: 3, poseMs: 1.5 });
    bench.frame(20);
    expect(bench.readings()).toEqual({ standing: 1, flyingRagdolls: 1, flyingPieces: 0, lying: 4, bodies: 12, physicsMs: 2, physicsPeakMs: 3, poseMs: 1, frameMs: 18 });
  });
});
