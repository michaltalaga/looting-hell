/** How long the player plays, counting only while they are at it. */
export interface PlayTimer {
  /** Whole seconds played since it was last asked. */
  take(): number;
}
