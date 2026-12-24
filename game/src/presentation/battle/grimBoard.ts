import type { Board } from "../../domain/battle/board";
import type { Mood, Soil } from "../../domain/model/battlefield";

/** What each ordinary ground turns into where the land is cursed; hell's own grounds are grim as they are. */
const CURSED: Readonly<Partial<Record<Soil, Soil>>> = { grass: "blight", earth: "mire" };
/** Dusk under a dead sky, whatever the place. */
const DUSK: Mood = { sky: "#0c090b", fog: "#3a2e30", darkness: 35 };

const made = new WeakMap<Board, Board>();

/** An ordinary battlefield made grim: dead grass and bloody mud at dusk, everything on it where it was. */
export function grimBoard(board: Board): Board {
  const grim = made.get(board) ?? { ...board, soil: CURSED[board.soil] ?? board.soil, mood: DUSK };
  made.set(board, grim);
  return grim;
}
