/** How long each reading of the frame rate counts frames over, in seconds: often enough to follow, slow enough to read. */
const SAMPLE_SECONDS = 0.5;
const MS_PER_SECOND = 1000;

/** The frame rate over the last sample: frames a second, and how long the average frame took. */
export interface FrameRateReading {
  readonly perSecond: number;
  readonly frameMs: number;
}

/** Counts frames as they are drawn and gives a new reading twice a second. */
export class FrameRateMeter {
  private frames = 0;
  private seconds = 0;

  /** One more frame, which took `seconds`: a new reading once the sample is long enough, else null. */
  tick(seconds: number): FrameRateReading | null {
    this.frames += 1;
    this.seconds += seconds;
    if (this.seconds < SAMPLE_SECONDS) return null;
    const reading = { perSecond: this.frames / this.seconds, frameMs: (this.seconds * MS_PER_SECOND) / this.frames };
    this.frames = 0;
    this.seconds = 0;
    return reading;
  }
}
