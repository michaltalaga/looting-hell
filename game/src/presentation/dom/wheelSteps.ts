/** A turn of at least this much of a notch at once is a push of a mouse's wheel, however far the system has it scroll; less comes from a touchpad, or a wheel without notches. */
const A_PUSH = 0.5;

/** Counts how a wheel is turned in whole steps: one for each push of a mouse's wheel, and one for each whole notch that finer turns add up to. */
export class WheelSteps {
  private partly = 0;

  /** The step up or down that this turn makes, more than 0 being up; 0 for none yet. */
  take(notches: number): 1 | 0 | -1 {
    this.partly = notches * this.partly < 0 ? notches : this.partly + notches;
    if (Math.abs(notches) < A_PUSH && Math.abs(this.partly) < 1) return 0;
    this.partly = 0;
    return notches > 0 ? 1 : -1;
  }
}
