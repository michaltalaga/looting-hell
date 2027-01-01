import type { MissionCardModel } from "../../../application/view/missionCardModel";
import type { Picture } from "../../picture";
import { fontReady, pageFont } from "../fonts/pageFont";
import { GOLD_PICTURES } from "../paintedIcons";
import { layPicture, pictureOf } from "./layPicture";
import type { MissionPictures, SheetStrip } from "../../board/missionBoardView";
import type { SheetHang } from "./sheetHang";
import { hangOf } from "./sheetHang";
import type { SheetStyle } from "./sheetPainter";
import { paintSheets } from "./sheetPainter";

/** What pictures are loaded and drawn with. */
export interface PaintTools {
  /** Makes a canvas so many points wide and high; its context is null in a browser that draws none. */
  readonly makeCanvas: (wide: number, high: number) => HTMLCanvasElement;
  readonly loadImage: (url: string) => Promise<HTMLImageElement>;
}

/** A picture that is painted once it is loaded and laid out. */
export interface Painting {
  readonly element: HTMLElement;
  /** Kept once it is seen where it lies on the page, or can't be: until then it is empty. */
  readonly isPainted: Promise<void>;
}

/** How finely a look draws: one of its points is so many of the page's pixels wide, and in pixel art each of them is to be seen. */
export interface Grain {
  readonly size: number;
  readonly isPixelArt: boolean;
}

/** A part of a map right across it, from so far down to so far. */
export interface Strip {
  readonly from: number;
  readonly to: number;
}

/** A picture that changes from moment to moment, laid over a map. */
export interface Film {
  readonly element: HTMLCanvasElement;
  show(frame: Picture): void;
}

/** Where on a map a film lies: right across it, so far down, of so many points in all. */
export interface FilmPlace {
  readonly from: number;
  readonly to: number;
  readonly high: number;
}

/** How the missions' sheets are drawn in one of the game's looks. It draws the ones to be read on the page and, as one picture, the same ones seen from across the camp, so that they look alike. */
export interface SheetDrawing {
  readonly grain: Grain;
  /** Tells the styles of a sheet, and of all that is on it, that it is drawn so; gives what has them forget it. */
  mark(sheet: HTMLElement): () => void;
  /** How the sheet at this place on the board hangs. */
  hang(index: number): SheetHang;
  /** Lays a parchment under what a sheet says; gives what takes it away again. */
  layPaper(sheet: HTMLElement, url: string): () => void;
  /** A picture printed on a sheet. */
  print(url: string): HTMLElement;
  /** A map painted on a parchment of its own, to fill the room it is given; `colours`: the few it is brought to as pixel art. */
  map(url: string, colours: readonly string[]): Painting;
  /** What is on a strip of such a map, drawn so many of the look's points wide and high; null in a browser that draws none. */
  mapStrip(url: string, colours: readonly string[], size: { readonly wide: number; readonly high: number }, strip: Strip): Promise<Picture | null>;
  /** A film over such a map; null in a browser that draws none. */
  film(place: FilmPlace, colours: readonly string[]): Film | null;
  strip(missions: readonly MissionCardModel[], pictures: MissionPictures): Promise<SheetStrip | null>;
}

/** The finest that is drawn on a canvas for a screen with more dots than the page has pixels: beyond that nobody sees more, and it takes long. */
const FINEST = 1.5;

/** The sheets as they are in ordinary 3D: parchment and prints as they were painted, hung a little askew. */
export class SmoothSheets implements SheetDrawing {
  private readonly tools: PaintTools;

  constructor(tools: PaintTools) {
    this.tools = tools;
  }

  get grain(): Grain {
    return { size: 1 / Math.min(FINEST, Math.max(1, window.devicePixelRatio)), isPixelArt: false };
  }

  mark(sheet: HTMLElement): () => void {
    sheet.classList.add("smooth");
    return () => sheet.classList.remove("smooth");
  }

  hang(index: number): SheetHang {
    return hangOf(index);
  }

  layPaper(sheet: HTMLElement, url: string): () => void {
    sheet.style.setProperty("--sheet", `url("${url}")`);
    return () => sheet.style.removeProperty("--sheet");
  }

  print(url: string): HTMLImageElement {
    return Object.assign(document.createElement("img"), { src: url, alt: "" });
  }

  map(url: string): Painting {
    const element = this.print(url);
    return { element, isPainted: element.decode().catch(() => undefined) };
  }

  async mapStrip(url: string, _: readonly string[], { wide, high }: { readonly wide: number; readonly high: number }, { from, to }: Strip): Promise<Picture | null> {
    const image = await this.tools.loadImage(url);
    const [across, down] = [image.naturalWidth / wide, image.naturalHeight / high];
    const context = this.tools.makeCanvas(wide, to - from).getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, from * down, wide * across, (to - from) * down, 0, 0, wide, to - from);
    return pictureOf(context);
  }

  film({ from, to, high }: FilmPlace): Film | null {
    const element = this.tools.makeCanvas(1, 1);
    const context = element.getContext("2d");
    if (!context) return null;
    Object.assign(element.style, { inset: `${(100 * from) / high}% 0 auto`, height: `${(100 * (to - from)) / high}%` });
    return {
      element,
      show(frame) {
        const { width, height } = frame;
        if (element.width !== width || element.height !== height) Object.assign(element, { width, height });
        layPicture(context, frame);
      },
    };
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
  sign: { picture: GOLD_PICTURES.painted, high: 24, gap: 6 },
};

/** The sheets side by side, painted from their own parchments and prints as `style` says, `finish` changing each picture first. */
export async function paintedStrip(missions: readonly MissionCardModel[], pictures: MissionPictures, drawing: SheetDrawing, style: SheetStyle, tools: PaintTools): Promise<SheetStrip | null> {
  const hangs = missions.map((_, index) => drawing.hang(index));
  const [papers, prints, sign] = await Promise.all([
    Promise.all(hangs.map(({ paper }) => tools.loadImage(paper))),
    Promise.all(missions.map(({ missionId, print = missionId }) => {
      const picture = pictures.get(print);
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
