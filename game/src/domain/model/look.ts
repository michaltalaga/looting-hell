/**
 * How a fighter type looks: the body it is built on, its skin, the parts it wears and holds, and
 * the colours of its clothes. Content, edited in the content editor; ids name bodies and parts.
 */
export interface FighterLook {
  readonly body: string;
  readonly skin: string;
  /** A head part in place of the body's own head, the word "headless", or null for its own. */
  readonly head: string | null;
  readonly hat: string | null;
  readonly rightHand: string | null;
  readonly leftHand: string | null;
  readonly back: string | null;
  /** The colour of each layer of clothing worn, or null where it isn't worn. */
  readonly clothes: Readonly<Record<string, string | null>>;
}

export interface Axes {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** The bones of a figure that things hang at, whoever's models it is made of: whatever takes both hands hangs from the right one. */
export const SOCKETS = { head: "socket_head", rightHand: "socket_hand_r", leftHand: "socket_hand_l", back: "socket_back" } as const;

/** The one mesh that a figure made ready for the game is joined into, with all it wears. */
export const WHOLE_FIGURE = "fighter";

/** How a part sits at its socket: turned (degrees about the socket's own axes), then moved (metres along them). */
export interface PartFit {
  readonly turn: Axes;
  readonly offset: Axes;
}

/** A part a look can name: its model hangs at a socket, placed by its fit. Content, edited in the content editor. */
export interface PartDefinition {
  readonly id: string;
  readonly name: string;
  readonly fit: PartFit;
}

/** How a lasting injury shows on a figure: by meshes that its model holds for it, hidden until then. */
export interface InjuryMark {
  /** What is drawn of the figure once it has the injury, such as a peg leg. */
  readonly adds: readonly string[];
  /** What no longer is, such as the body with both its legs. */
  readonly drops?: readonly string[];
  /** Which of its two eyes is gone, as its model counts them, where a look draws the eyes itself. */
  readonly lostEye?: 0 | 1;
}
