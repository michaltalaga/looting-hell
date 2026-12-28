/** A relic a band keeps, as whoever points at it, or clicks it, is told of it. */
export interface RelicModel {
  readonly lootId: string;
  readonly name: string;
  /** What it is good for, as far as the band knows. */
  readonly opens: string;
  /** Where it comes from, and what is said of it; null for one with no story yet. */
  readonly story: string | null;
}
