import type { GameLook } from "../application/options/gameLook";
import { PixelSheets } from "../presentation/dom/board/pixelSheets";
import type { PaintTools, SheetDrawing } from "../presentation/dom/board/sheetDrawing";
import { SmoothSheets } from "../presentation/dom/board/sheetDrawing";
import { GAME_LOOKS } from "./gameLooks";

/** What the page itself loads and draws pictures with; each is loaded once and then kept, as sheets are drawn again and again. */
function pageTools(): PaintTools {
  const loaded = new Map<string, Promise<HTMLImageElement>>();
  return {
    makeCanvas: (wide, high) => Object.assign(document.createElement("canvas"), { width: wide, height: high }),
    loadImage(url) {
      const image = loaded.get(url) ?? load(url);
      loaded.set(url, image);
      image.catch(() => loaded.delete(url));
      return image;
    },
  };
}

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** How the missions' sheets are drawn in the look the player has chosen for the game: as pixel art in its own pixels where the picture is made of squares, or else as they were painted. */
export function missionSheets(look: GameLook, tools: PaintTools = pageTools()): () => SheetDrawing {
  const smooth = new SmoothSheets(tools);
  const inPixels = new Map(GAME_LOOKS.flatMap((each) => (each.manner === "3d" ? [] : [[each.id, new PixelSheets(tools, each.squares)] as const])));
  return () => inPixels.get(look.chosen.id) ?? smooth;
}
