/** Whether the player may use debug mode's tools, such as adding gold, to test the game. */
export interface DebugAccess {
  /** Resolves to true when they may; one that can't be known counts as no. */
  allowed(): Promise<boolean>;
}
