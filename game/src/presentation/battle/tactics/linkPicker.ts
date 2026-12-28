import type { PieceOf } from "../../ui/piece";
import { line, link, menu } from "../../ui/pieces";

/** One of the battles that the links lead to: what it is known by in the address, and what its link says. */
export interface LinkChoice {
  readonly id: string;
  readonly name: string;
}

/** What is picked, for a screen reader and, where it needs saying, before the links; what from, which of it this battle has, and where each leads. */
export interface LinkPicking {
  readonly what: string;
  readonly label?: string;
  readonly choices: readonly LinkChoice[];
  readonly chosen: string;
  readonly addressOf: (id: string) => string;
}

/** Links side by side to the same battle with something else about it, the one being fought marked. */
export const linkPicker = ({ what, label, choices, chosen, addressOf }: LinkPicking): PieceOf<"part"> => menu({ name: "link-picker", key: what, label: what }, label && line({ name: "link-picker-label" }, label), ...choices.map(({ id, name }) => link({ name: "link-choice", key: id, to: addressOf(id), isHere: id === chosen }, name)));
