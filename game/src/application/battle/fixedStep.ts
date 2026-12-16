/** Seconds of battle in one step. Fixed, so the same orders always play out the same way. */
export const STEP_SECONDS = 1 / 30;
/** The most steps run for one frame: a frame later than this loses the rest rather than freezing the page. */
const MOST_STEPS_AT_ONCE = 15;

/** Turns the uneven time between frames into whole steps of the same length. */
export class FixedStep {
  private carried = 0;

  /** Runs as many steps as the time since the last frame holds; says how many. */
  run(elapsedSeconds: number, step: (seconds: number) => void): number {
    this.carried = Math.min(this.carried + Math.max(0, elapsedSeconds), STEP_SECONDS * MOST_STEPS_AT_ONCE);
    let steps = 0;
    while (this.carried >= STEP_SECONDS) {
      step(STEP_SECONDS);
      this.carried -= STEP_SECONDS;
      steps += 1;
    }
    return steps;
  }
}
