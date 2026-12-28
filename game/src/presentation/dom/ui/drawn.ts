import type { Child, Piece, PieceKinds, PieceOf } from "../../ui/piece";

/** A piece as it is on the page now. */
export interface Drawn<Shown> {
  /** What it is drawn of, in its order. */
  readonly nodes: readonly Node[];
  /** Has it show this from now on, which is of the same kind. */
  show(piece: Shown): void;
  /** Whether it lies over what comes before it, which can't be reached then. */
  readonly liesOver?: boolean;
  /** Called once it is where it belongs on the page. */
  readonly arrived?: () => void;
  /** Lets go of whatever it listens to, right before it is taken off the page. */
  leave(): void;
}

/** What pieces are put in: it takes whatever an element is to hold, again and again. */
export interface Holder {
  show(children: readonly Child[]): void;
  leave(): void;
}

/** What a piece is drawn with: the way to have other pieces in an element of its own. */
export interface DrawnWith {
  readonly holding: (element: Element) => Holder;
  readonly draw: (piece: Piece) => Drawn<Piece>;
}

/** How one kind of piece is drawn. */
export type Drawer<Kind extends keyof PieceKinds> = (piece: PieceOf<Kind>, by: DrawnWith) => Drawn<PieceOf<Kind>>;
export type Drawers = { readonly [Kind in keyof PieceKinds]: Drawer<Kind> };
