import type { PlayerOptions } from "../application/options/playerOptions";
import type { CursorShape } from "../domain/model/cursorInPixels";
import type { CursorDrawing } from "../presentation/dom/cursor/cursorPicture";
import { GameCursor } from "../presentation/dom/cursor/gameCursor";
import { PaintedCursor } from "../presentation/dom/cursor/paintedCursor";
import { PixelCursor } from "../presentation/dom/cursor/pixelCursor";
import { CURSOR_PIECES } from "../presentation/dom/uiKit";
import { GAME_LOOKS } from "./gameLooks";
import { PIXEL_CURSORS, STAND_IN_KIT } from "./theme";
import { BUNDLED_KITS } from "./uiKits";

/** A warband's cursor, painted and in pixel art. */
interface WarbandCursor {
  readonly painted: CursorDrawing;
  readonly inPixels: CursorDrawing;
}

/** The warband's own cursor, or null where it has none yet. */
async function ownCursor(warband: string): Promise<WarbandCursor | null> {
  const kit = await BUNDLED_KITS.kitFor(warband);
  const pieceFor = (shape: CursorShape) => kit.get(CURSOR_PIECES[shape]);
  const [arrow, hand, strike, shoot, pixels] = [pieceFor("arrow"), pieceFor("hand"), pieceFor("strike"), pieceFor("shoot"), PIXEL_CURSORS.get(warband)];
  return arrow && hand && strike && shoot && pixels ? { painted: new PaintedCursor({ arrow, hand, strike, shoot }), inPixels: new PixelCursor(pixels) } : null;
}

/** The mouse's cursor of a warband, or, where it has none or the page is no warband's, that of the one whose buttons such a page wears. */
export async function cursorOf(warband: string): Promise<WarbandCursor> {
  const cursor = (await ownCursor(warband)) ?? (await ownCursor(STAND_IN_KIT));
  if (!cursor) throw new Error("No warband has a cursor");
  return cursor;
}

/** What the cursor goes by: its size, and the look of the page, where the player chooses one. */
type CursorOptions = Pick<PlayerOptions, "cursorSize"> & Partial<Pick<PlayerOptions, "look">>;

/**
 * Gives a page of the game its cursor, in the size and the look the player has chosen, changing with them. It begins with the one of pages that are
 * no warband's; the function given back changes it for a warband's own.
 */
export function composeCursor(page: Document, { look, cursorSize }: CursorOptions): (warband: string) => Promise<void> {
  const cursor = new GameCursor(page);
  let worn: WarbandCursor | null = null;
  const wear = () => {
    const manner = GAME_LOOKS.find(({ id }) => id === look?.chosen.id)?.manner;
    if (worn) cursor.wear((manner === "pixel art" ? worn.inPixels : worn.painted).at(cursorSize.chosen.pixels));
  };
  look?.listen(wear);
  cursorSize.listen(wear);
  const wearOf = async (warband: string) => {
    worn = await cursorOf(warband);
    wear();
  };
  void wearOf(STAND_IN_KIT);
  return wearOf;
}
