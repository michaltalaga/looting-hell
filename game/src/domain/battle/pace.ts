/** How a fighter's legs take it along its way. */
export type Gait = "walking" | "running";

/** How fast fighters are shown going their ways, for the player to choose. It decides nothing: whoever is reached is reached at any pace. */
export interface Pace {
  readonly id: string;
  readonly name: string;
  /** In metres a second. */
  readonly speed: number;
  readonly gait: Gait;
}
