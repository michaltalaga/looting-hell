import type { LookChoice } from "../../../application/view/offeredOptions";
import type { PieceOf } from "../piece";
import { image, line, pressable } from "../pieces";
import "./lookCard.css";

/** A card to choose a look by, marked when it is the one now. */
export function lookCard({ id, name, picture }: LookChoice, isChosen: boolean, pick: (id: string) => void): PieceOf<"button"> {
  return pressable({ name: isChosen ? "look-card chosen" : "look-card", key: `look:${id}`, marks: { look: id }, isOn: isChosen, press: () => pick(id) }, ...lookCardFace(name, picture));
}

/** What any such card shows: a picture, or a plain ground where there is none, with a name under it. */
export function lookCardFace(name: string, picture: string | null): readonly [PieceOf<"image" | "part">, PieceOf<"part">] {
  return [picture ? image(picture, { name: "look-picture" }) : line({ name: "look-picture plain", unread: true }), line({ name: "look-card-name" }, name)];
}
