/** Something that whoever had a mission done was brought and keeps where they live. */
export interface StowedModel {
  /** The mission it was brought from, by id. */
  readonly id: string;
  /** Whose it is, by their id among those who live in the camps. */
  readonly ownerId: string;
  /** The prop it is, by id. */
  readonly propId: string;
}
