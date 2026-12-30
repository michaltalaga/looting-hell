import type { PieceOf } from "../../ui/piece";
import { box, paragraph } from "../../ui/pieces";
import { splashDark } from "../splash/battleSplash";
import "./openingSplash.css";

/** What a battle is called, and why things are there as they are, where that is told. */
export interface ToldOfBattle {
  readonly place: string;
  readonly premise?: string | null;
}

/** Hell's dark with what the battle to come is, while it is made ready; it goes once there is something to see. */
export const openingDark = (isGone: boolean, { place, premise }: ToldOfBattle): PieceOf<"part"> => splashDark(isGone, box({ name: "splash-told" }, paragraph({ name: "splash-line" }, place), premise && paragraph({ name: "splash-why" }, premise)));
