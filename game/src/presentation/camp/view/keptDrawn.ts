/** What is to be drawn on a board that stands in the camp, and hung up there once it is. */
export interface Drawn<Shown, Picture> {
  /** What it is, for whoever reads what went wrong, such as "The missions' sheets". */
  readonly name: string;
  readonly draw: (shown: Shown) => Promise<Picture | null>;
  /** Hangs it up in place of what was there; null where it couldn't be drawn. */
  readonly hang: (picture: Picture | null) => void;
  /** Whether anybody still looks by the time it is drawn. */
  readonly isWanted: () => boolean;
}

/** Has what is on a board drawn anew whenever it is something else than before: the missions' sheets, or a number in chalk. */
export class KeptDrawn<Shown, Picture> {
  private readonly drawn: Drawn<Shown, Picture>;
  /** What hangs there, or will once it is drawn, and on which board. */
  private hung = "";
  private isDrawing = false;

  constructor(drawn: Drawn<Shown, Picture>) {
    this.drawn = drawn;
  }

  /** Whether it is still being drawn. */
  get loading(): boolean {
    return this.isDrawing;
  }

  /** `board` is another once the board was set up anew, with nothing on it. */
  show(board: string, shown: Shown): void {
    const { name, draw, hang, isWanted } = this.drawn;
    const key = JSON.stringify([board, shown]);
    if (key === this.hung) return;
    this.hung = key;
    this.isDrawing = true;
    draw(shown).catch((error: unknown) => {
      console.warn(`${name} couldn't be drawn`, error);
      return null;
    }).then((picture) => {
      if (key !== this.hung || !isWanted()) return;
      this.isDrawing = false;
      hang(picture);
    }).catch((error: unknown) => console.warn(`${name} couldn't be hung up`, error));
  }
}
