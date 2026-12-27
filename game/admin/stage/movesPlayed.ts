import type { AnimationGroup } from "@babylonjs/core";
import type { Move } from "./figure.ts";
import { animationsOf } from "./shownFigure.ts";
import type { Shown } from "./shownFigure.ts";
import { WorkedMoves } from "./workedMoves.ts";

/** The move a figure is shown making at first. */
const FIRST_MOVE = "idle";
/** How far through a move each figure is ahead of the one before it, as a share of the move: the golden section, which keeps any few of them as far apart as they can be. */
const APART = 0.618;
/** How long a figure stays as a move that ends leaves it, such as lying dead, before it makes the move again, in seconds. */
const REST = 0.9;

/** The moves that the figures on a stage make: which there are, and the one they make now, over and over. */
export class MovesPlayed {
  /** The move they were asked for last, whether or not any of them can make it. */
  asked = FIRST_MOVE;
  private figures: readonly Shown[] = [];
  /** The clips that came to their end, each with how long it still rests before it is played again, in seconds. */
  private readonly resting = new Map<AnimationGroup, number>();
  private readonly workedMoves = new WorkedMoves(REST);

  /** The figures whose moves these are from now on; none of them moves until one is played. */
  take(figures: readonly Shown[]): void {
    this.stop();
    this.figures = figures;
    // Only a move that ends does so by itself: one that goes on and on is stopped.
    for (const clip of figures.flatMap(animationsOf)) clip.onAnimationGroupEndObservable.add(() => this.resting.set(clip, REST));
  }

  /** The moves the figures can make, each once: any of them may lack some. What stands by for scale has none to show. */
  all(): readonly Move[] {
    const moves = this.figures.flatMap((shown): readonly Move[] => (shown.forScale ? [] : [...shown.moves, ...shown.worked]));
    return moves.filter((move, index) => moves.findIndex((other) => other.id === move.id) === index);
  }

  /** The move the figures were last asked for that any of them can make, or their first. */
  playing(): string | undefined {
    const moves = this.all();
    return (moves.find((move) => move.id === this.asked) ?? firstOf(moves))?.id;
  }

  /** Every figure makes this move, over and over; one that can't makes its first, as what stands by for scale always does. Those that go on and on are each at a moment of their own. */
  play(id: string): void {
    this.asked = id;
    this.stop();
    for (const [index, shown] of this.figures.entries()) {
      const worked = shown.worked.find((candidate) => candidate.id === id) ?? shown.worked[0];
      if (worked && shown.worker) this.workedMoves.play(worked, shown.worker);
      const move = (shown.forScale ? undefined : shown.moves.find((candidate) => candidate.id === id)) ?? firstOf(shown.moves);
      for (const clip of animationsOf(shown)) {
        clip.stop(true);
        if (clip.name !== move?.clip) continue;
        clip.start(!move.ends);
        if (!move.ends) clip.goToFrame(clip.from + ((index * APART) % 1) * (clip.to - clip.from));
      }
    }
  }

  update(seconds: number): void {
    this.playAgain(seconds);
    this.workedMoves.update(seconds);
  }

  private stop(): void {
    this.resting.clear();
    this.workedMoves.stop();
  }

  /** Plays the clips that have rested long enough once more. */
  private playAgain(seconds: number): void {
    for (const [clip, left] of this.resting) {
      if (left > seconds) this.resting.set(clip, left - seconds);
      else {
        this.resting.delete(clip);
        clip.start(false);
      }
    }
  }
}

/** The move a figure makes when it can't make the one asked for. */
function firstOf<Each extends Move>(moves: readonly Each[]): Each | undefined {
  return moves.find((move) => move.id === FIRST_MOVE) ?? moves[0];
}
