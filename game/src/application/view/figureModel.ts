/** A fighter drawn as a small painted figure, in the colours of their look. */
export interface FigureModel {
  readonly name: string;
  /** What kind of fighter they are, such as the warband's leader or a hireling. */
  readonly role: string;
  readonly leader: boolean;
  readonly skin: string;
  readonly upper: string;
  readonly lower: string;
  /** Whether the lower colour is a skirt rather than trousers. */
  readonly skirt: boolean;
  readonly armour: string | null;
  readonly feet: string;
  readonly hat: boolean;
}
