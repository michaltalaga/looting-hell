import type { RandomSource } from "../../../../../domain/ports/randomSource";
import type { BattleEffects } from "../battleEffects.ts";
import type { BenchReadings } from "./benchHud.ts";
import { blastPlan } from "./blastPlan.ts";
import type { BlastRule, Spot } from "./blastPlan.ts";
import { RollingMeter } from "./rollingMeter.ts";
import type { StandingFighter } from "./standInCrowd.ts";

/** Where the bench's fighters stand. */
export interface StandingCrowd {
  fighters(): readonly StandingFighter[];
}

/** Where blasts go off, for showing them. */
export interface BlastShow {
  at(spot: Spot): unknown;
}

/** How many bombs fall at once in a carpet bombing. */
const CARPET_BOMBS = 5;
/** Frames the bench averages its readings over: about a second. */
const READING_FRAMES = 60;

/** The test bench's game: bombs dropped on a crowd, and what the effects cost meanwhile. */
export class BlastBench {
  private readonly crowd: StandingCrowd;
  private readonly effects: BattleEffects;
  private readonly show: BlastShow;
  private readonly random: RandomSource;
  private readonly rule: BlastRule;
  private readonly physics = new RollingMeter(READING_FRAMES);
  private readonly poses = new RollingMeter(READING_FRAMES);
  private readonly frames = new RollingMeter(READING_FRAMES);

  constructor(crowd: StandingCrowd, effects: BattleEffects, show: BlastShow, random: RandomSource, rule: BlastRule) {
    this.crowd = crowd;
    this.effects = effects;
    this.show = show;
    this.random = random;
    this.rule = rule;
  }

  /** A bomb at `spot`: the nearest are torn apart, those further off thrown. */
  bomb(spot: Spot): void {
    this.show.at(spot);
    for (const hit of blastPlan(spot, this.crowd.fighters(), this.rule)) {
      if (hit.kind === "tear") this.effects.tearApart(hit.id, hit.push);
      else this.effects.throwFighter(hit.id, hit.push);
    }
  }

  /** A bomb at a fighter picked at random, or at the middle of the board when nobody stands. */
  bombAnywhere(): void {
    const fighters = this.crowd.fighters();
    const target = fighters[Math.floor(this.random.next() * fighters.length)];
    this.bomb(target ? { x: target.x, z: target.z } : { x: 0, z: 0 });
  }

  carpetBomb(): void {
    for (let bomb = 0; bomb < CARPET_BOMBS; bomb++) this.bombAnywhere();
  }

  /** Takes this frame's costs into the readings. */
  frame(frameMs: number): void {
    const stats = this.effects.stats();
    this.physics.add(stats.physicsMs);
    this.poses.add(stats.poseMs);
    this.frames.add(frameMs);
  }

  readings(): BenchReadings {
    const stats = this.effects.stats();
    return {
      standing: this.crowd.fighters().length,
      flyingRagdolls: stats.flyingRagdolls,
      flyingPieces: stats.flyingPieces,
      lying: stats.lying,
      bodies: stats.bodies,
      physicsMs: this.physics.average(),
      physicsPeakMs: this.physics.peak(),
      poseMs: this.poses.average(),
      frameMs: this.frames.average(),
    };
  }
}
