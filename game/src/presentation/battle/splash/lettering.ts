import type { PieceOf } from "../../ui/piece";
import { box, image, paragraph } from "../../ui/pieces";
import "./lettering.css";

/** A title's lettering: a picture of an empty parchment, and the words printed on it. */
export interface Lettering {
  /** The empty parchment the words are laid on. */
  readonly parchment: string;
  readonly words: string;
  readonly width: number;
  readonly height: number;
  /** How far down the parchment the middle of the words is, as a share of the picture's height: clear of the seal. */
  readonly middle: number;
  /** How large the letters are, as a share of the picture's width. */
  readonly letters: number;
}

/** The parchment is asked for as soon as it is on a screen, seen or not, so that it is there when its title's turn comes. */
export const lettering = ({ parchment, words, width, height, middle, letters }: Lettering): PieceOf<"part"> =>
  box(
    { name: "splash-lettering", amounts: { ratio: width / height, middle, letters }, printedOn: parchment },
    image(parchment),
    box({ name: "splash-ink" }, paragraph({ name: "splash-words" }, words)),
  );
