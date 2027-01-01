/** Something that whoever had a mission done was brought and keeps where they live, or that lies ready where it is to be built with. */
export interface StowedModel {
  /** The mission it was brought from, or the loot it is, by id. */
  readonly id: string;
  /** Whose it is, by their id among those who live in the camps, or which improvement is to be built with it. */
  readonly ownerId: string;
  /** The prop it is, by id. */
  readonly propId: string;
}
