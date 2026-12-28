import type { About, Child, PieceOf } from "../piece";
import { ground, line, tooltip } from "../pieces";
import "./tipSheet.css";

/** The small sheet that something pointed at is told of on: a scrap of the warband's own, charred, in pixel art where the game is. Its `name` is for its place. */
export const tipSheet = ({ name = "", ...about }: About, ...told: readonly Child[]): PieceOf<"part"> => tooltip({ ...about, name: `tip-sheet ${name}`.trim() }, ground({ name: "tip-ground" }), line({ name: "tip-words" }, ...told));
