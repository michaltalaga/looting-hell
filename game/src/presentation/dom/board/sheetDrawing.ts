import type { MissionCardModel } from "../../../application/view/viewModel";
import { goldPicture } from "../paintedIcons";
import type { MissionPictures, SheetStrip } from "./missionBoardView";
import type { SheetHang } from "./sheetHang";
import { hangOf } from "./sheetHang";
import type { SheetStyle } from "./sheetPainter";
import { paintSheets } from "./sheetPainter";

/** How long the sheets seen from across the camp wait for their fonts, in ms, before they are written in others. */
const FONT_PATIENCE_MS = 1500;

/** What pictures are loaded and drawn with. */
export interface PaintTools {
  /** Makes a canvas so many points wide and high; its context is null in a browser that draws none. */
  readonly makeCanvas: (wide: number, high: number) => HTMLCanvasElement;
  readonly loadImage: (url: string) => Promise<HTMLImageElement>;
}

/** How the missions' sheets are drawn in one of the game's looks. It draws the ones to be read on the page and, as one picture, the same ones seen from across the camp, so that they look alike. */
export interface SheetDrawing {
  /** The class of a sheet drawn so, for its styles. */
  readonly className: string;
  /** How the sheet at this place on the board hangs. */
  hang(index: number): SheetHang;
  /** Lays a parchment under what a sheet says. */
  layPaper(sheet: HTMLElement, url: string): void;
  /** A picture printed on a sheet. */
  print(url: string): HTMLElement;
  strip(missions: readonly MissionCardModel[], pictures: MissionPictures): Promise<SheetStrip | null>;
}

/** The sheets as they are in ordinary 3D: parchment and prints as they were painted, hung a little askew. */
export class SmoothSheets implements SheetDrawing {
  readonly className = "smooth";
  private readonly tools: PaintTools;

  constructor(tools: PaintTools) {
    this.tools = tools;
  }

  hang(index: number): SheetHang {
    return hangOf(index);
  }

  layPaper(sheet: HTMLElement, url: string): void {
    sheet.style.setProperty("--sheet", `url("${url}")`);
  }

  print(url: string): HTMLElement {
    return Object.assign(document.createElement("img"), { src: url, alt: "" });
  }

  strip(missions: readonly MissionCardModel[], pictures: MissionPictures): Promise<SheetStrip | null> {
    return paintedStrip(missions, pictures, this, inFonts(SMOOTH, { name: "--quill", prize: "--quill" }), this.tools);
  }
}

const INK = { black: "#22140c", red: "#8a1c0e" } as const;
/** A sheet as `parchmentBoard.css` lays it out, at the size it has in a usual window. */
const SMOOTH: Unwritten = {
  wide: 274,
  pointsPerUnit: 1.4,
  margin: 25,
  top: 36,
  foot: 30,
  gap: 6,
  nail: { down: 20, size: 14 },
  name: { margin: 25, size: 30, step: 31, colour: INK.black },
  prize: { margin: 25, size: 23, step: 25, colour: INK.red },
  sign: { picture: goldPicture("3d"), high: 24, gap: 6 },
};

/** The sheets side by side, painted from their own parchments and prints as `style` says, `finish` changing each picture first. */
export async function paintedStrip(missions: readonly MissionCardModel[], pictures: MissionPictures, drawing: SheetDrawing, style: SheetStyle, tools: PaintTools): Promise<SheetStrip | null> {
  const hangs = missions.map((_, index) => drawing.hang(index));
  const [papers, prints, sign] = await Promise.all([
    Promise.all(hangs.map(({ paper }) => tools.loadImage(paper))),
    Promise.all(missions.map(({ missionId }) => {
      const picture = pictures.get(missionId);
      return picture ? tools.loadImage(picture) : Promise.resolve(null);
    })),
    tools.loadImage(style.sign.picture),
    fontReady(style.name.font),
    fontReady(style.prize.font),
  ]);
  const picture = paintSheets(missions, (_, index) => ({ paper: papers[index] as HTMLImageElement, print: prints[index] ?? null, sign }), style, tools.makeCanvas);
  return picture && { picture, hangs };
}

type Line = SheetStyle["name"];
/** How sheets are painted, but for the fonts, which only the page knows. */
export type Unwritten = Omit<SheetStyle, "name" | "prize"> & { readonly [Kind in "name" | "prize"]: Omit<Line, "font"> };

/** How sheets are painted, each of their lines in the font that the page's style sheet has under this name. */
export function inFonts(style: Unwritten, { name, prize }: Readonly<Record<"name" | "prize", `--${string}`>>): SheetStyle {
  return { ...style, name: { ...style.name, font: pageFont(name) }, prize: { ...style.prize, font: pageFont(prize) } };
}

function pageFont(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "serif";
}

/** Waits for the font, but not for long: a sheet across the camp can be read in any. */
async function fontReady(font: string): Promise<void> {
  const loaded = Promise.resolve(document.fonts?.load(`20px ${font}`)).catch(() => undefined);
  await Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, FONT_PATIENCE_MS))]);
}
