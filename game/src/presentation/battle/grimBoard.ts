import type { BoardPicture } from "../../application/view/battle/boardPicture";
import type { Mood, Soil } from "../../domain/model/scenery";

/** What each ordinary ground turns into where the land is cursed; hell's own grounds are grim as they are. */
const CURSED: Readonly<Partial<Record<Soil, Soil>>> = { grass: "blight", earth: "mire" };
/** Dusk under a dead sky, whatever the place, which keeps its own colours, its mist and what lies round it. */
const DUSK: Pick<Mood, "sky" | "fog" | "darkness"> = { sky: "#0c090b", fog: "#3a2e30", darkness: 35 };

const made = new WeakMap<BoardPicture, BoardPicture>();

/** An ordinary battlefield made grim: dead grass and bloody mud at dusk, everything on it where it was. */
export function grimBoard(board: BoardPicture): BoardPicture {
  const grim = made.get(board) ?? { ...board, soil: CURSED[board.soil] ?? board.soil, mood: { ...board.mood, ...DUSK } };
  made.set(board, grim);
  return grim;
}
