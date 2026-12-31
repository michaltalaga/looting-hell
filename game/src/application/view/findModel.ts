/** Something the camp's stray has brought, or may bring, as whoever points at it, or clicks it, is told of it. */
export interface FindModel {
  /** This one thing: the boots of two dead are two of them. */
  readonly id: string;
  /** What kind of thing it is, by id: it looks like that, and what he steals it from names it so. */
  readonly kind: string;
  readonly name: string;
  readonly story: string;
  /** What a click on it does, in a few words. */
  readonly opens: string;
  /** Whose grave it comes from, by their id; null for what was no dead one's. */
  readonly whose: string | null;
  /** Whether he is after such things now; what he has brought before stays where he put it. */
  readonly isWanted: boolean;
}
