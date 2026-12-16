import { Color3, Matrix, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../../src/domain/battle/battleState.ts";
import type { BakedBody } from "../../../../../src/presentation/battle/babylon/bakedBody.ts";
import type { FighterPose } from "../../../../../src/presentation/battle/babylon/fighterCrowd.ts";
import { BenchCrowd } from "../../../../../src/presentation/battle/babylon/physics/bench/benchCrowd.ts";
import type { DrawnCrowd } from "../../../../../src/presentation/battle/babylon/physics/bench/benchCrowd.ts";
import { standingFighter } from "../../../../../src/presentation/battle/babylon/physics/bench/benchFighters.ts";
import type { FighterFigure } from "../../../../../src/presentation/battle/fighterFigure.ts";

const FIGURE: FighterFigure = { body: "models/bodies/man.glb", show: ["body"], tints: {}, held: [] };
const OTHER: FighterFigure = { ...FIGURE, show: ["body", "head"] };

class FakeCrowd implements DrawnCrowd {
  readonly drawn: { ids: string[]; figures: (FighterFigure | null)[]; time: number }[] = [];
  readonly hidden: string[] = [];
  readonly asked: [string, FighterFigure | null][] = [];
  readonly pose: FighterPose = { position: Vector3.Zero(), turn: 0, placement: Matrix.Identity(), clip: "idle", row: 0, body: {} as BakedBody, wears: [{ part: 0, colour: Color3.White() }] };
  draw(fighters: readonly BattleFighter[], figureOf: (fighter: BattleFighter) => FighterFigure | null, time: number): void {
    this.drawn.push({ ids: fighters.map((fighter) => fighter.id), figures: fighters.map(figureOf), time });
  }
  poseOf(fighterId: string, figure: FighterFigure | null): FighterPose | null {
    this.asked.push([fighterId, figure]);
    return fighterId === "a" ? this.pose : null;
  }
  hide(fighterId: string): void {
    this.hidden.push(fighterId);
  }
}

function setUp() {
  const fake = new FakeCrowd();
  const crowd = new BenchCrowd(fake, [
    { fighter: standingFighter("a", { x: 1, z: 2 }, 0, "idle"), figure: FIGURE },
    { fighter: standingFighter("b", { x: 3, z: 4 }, 0, "moving"), figure: OTHER },
  ]);
  return { fake, crowd };
}

describe("BenchCrowd", () => {
  it("has the battle's crowd draw every fighter in its own figure, at the time given", () => {
    const { fake, crowd } = setUp();
    crowd.draw(2.5);
    expect(fake.drawn).toEqual([{ ids: ["a", "b"], figures: [FIGURE, OTHER], time: 2.5 }]);
  });

  it("counts a fighter it was told to hide as no longer standing, and has the crowd stop drawing it", () => {
    const { fake, crowd } = setUp();
    expect(crowd.fighters()).toEqual([{ id: "a", x: 1, z: 2 }, { id: "b", x: 3, z: 4 }]);
    crowd.hide("a");
    expect(crowd.fighters()).toEqual([{ id: "b", x: 3, z: 4 }]);
    expect(fake.hidden).toEqual(["a"]);
    crowd.draw(1);
    expect(fake.drawn[0]!.ids).toEqual(["a", "b"]);
  });

  it("asks the battle's crowd for a fighter's pose, and knows each fighter's figure", () => {
    const { fake, crowd } = setUp();
    expect(crowd.poseOf("a", FIGURE)).toBe(fake.pose);
    expect(crowd.poseOf("b", OTHER)).toBeNull();
    expect(fake.asked).toEqual([["a", FIGURE], ["b", OTHER]]);
    expect(crowd.figureOf("b")).toBe(OTHER);
    expect(crowd.figureOf("nobody")).toBeNull();
  });
});
