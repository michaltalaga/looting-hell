/** A relic a band keeps, as whoever points at it is told of it. */
export interface RelicModel {
  readonly lootId: string;
  readonly name: string;
  /** What it is good for, as far as the band knows. */
  readonly opens: string;
}
