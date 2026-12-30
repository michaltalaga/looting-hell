import type { Child, PieceOf } from "../piece";
import { line } from "../pieces";

/** The small plate on which a name stands over what it belongs to in a picture. */
export const plate = (...within: readonly Child[]): PieceOf<"part"> => line({ name: "plate" }, ...within);

/** Under the name on a plate, what somebody does, what something is for or how somebody died. */
export const trade = (words: string): PieceOf<"part"> => line({ name: "plate-trade" }, words);
