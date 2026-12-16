import type { BattleFighter } from "../../../../../domain/battle/battleState";
import type { FighterFigure } from "../../../fighterFigure";
import type { CrowdPoses } from "../crowdForEffects.ts";
import type { BlastTarget } from "../blastPlan.ts";

/** A fighter on the bench: where it stands in the battle's terms, and how it is drawn. */
export interface BenchFighter {
  readonly fighter: BattleFighter;
  readonly figure: FighterFigure;
}

/** The battle's crowd as the bench uses it: `FighterCrowd` gives it. */
export interface DrawnCrowd extends CrowdPoses {
  draw(fighters: readonly BattleFighter[], figureOf: (fighter: BattleFighter) => FighterFigure | null, time: number): void;
}

/** The bench's fighters, drawn by the battle's own crowd, and which of them still stand. */
export class BenchCrowd implements CrowdPoses {
  private readonly crowd: DrawnCrowd;
  private readonly all: readonly BattleFighter[];
  private readonly figures: ReadonlyMap<string, FighterFigure>;
  private readonly standing: Map<string, BattleFighter>;

  constructor(crowd: DrawnCrowd, fighters: readonly BenchFighter[]) {
    this.crowd = crowd;
    this.all = fighters.map((entry) => entry.fighter);
    this.figures = new Map(fighters.map((entry) => [entry.fighter.id, entry.figure]));
    this.standing = new Map(this.all.map((fighter) => [fighter.id, fighter]));
  }

  /** Where the fighters still standing are. */
  fighters(): BlastTarget[] {
    return [...this.standing.values()].map((fighter) => ({ id: fighter.id, x: fighter.at.x, z: fighter.at.z }));
  }

  figureOf(fighterId: string): FighterFigure | null {
    return this.figures.get(fighterId) ?? null;
  }

  /** Draws the fighters as they are at `seconds`; the crowd leaves out those it was told to hide. */
  draw(seconds: number): void {
    this.crowd.draw(this.all, (fighter) => this.figureOf(fighter.id), seconds);
  }

  poseOf(fighterId: string, figure: FighterFigure | null): ReturnType<CrowdPoses["poseOf"]> {
    return this.crowd.poseOf(fighterId, figure);
  }

  hide(fighterId: string): void {
    this.standing.delete(fighterId);
    this.crowd.hide(fighterId);
  }
}
