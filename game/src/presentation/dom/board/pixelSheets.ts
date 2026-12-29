import type { MissionCardModel } from "../../../application/view/missionCardModel";
import type { Picture } from "../../picture";
import { rgbOf } from "../../picture";
import { GOLD_PICTURES } from "../paintedIcons";
import { layPicture, pictureOf } from "./layPicture";
import type { MissionPictures, SheetStrip } from "../../board/missionBoardView";
import { pixelled } from "./pixels";
import type { Paints } from "./pixels";
import type { Film, FilmPlace, Grain, Painting, PaintTools, SheetDrawing, Strip, Unwritten } from "./sheetDrawing";
import { inFonts, paintedStrip } from "./sheetDrawing";
import type { SheetHang } from "./sheetHang";
import { hangOf } from "./sheetHang";
import type { PictureKind } from "./sheetPainter";

/** What is painted: a picture on a sheet, or a map on a parchment of its own. */
type Painted = PictureKind | "map";

const INK = rgbOf("#1c110b");
/** The washes a print is coloured with: reds, ochres and greens, browns for wood and leather, and greys where lines lie too close to be told apart. */
const WASHES = ["#5e1a10", "#8f2616", "#b8452a", "#8a5a1e", "#bf8a2c", "#dcb65c", "#4b4a2a", "#72743f", "#5a3d26", "#8a6a48", "#5c5147", "#8f8371", "#c2b18d"].map(rgbOf);
/** Parchment, from where the light falls on it to its burnt edge. */
const PARCHMENT = ["#dccba4", "#cdb98f", "#b9a279", "#9c8460", "#6f573b", "#3a281b"].map(rgbOf);

const PAINTS: Readonly<Record<PictureKind, Paints>> = {
  paper: { colours: PARCHMENT },
  print: { ink: INK, colours: WASHES, onPaper: true },
};
/** How many points of a picture are looked at along an art pixel's side: a print's, to find the ink in it. Of a parchment and of a map the mean is enough, which they have already once made that small. */
const LOOKED_AT: Readonly<Record<Painted, number>> = { paper: 1, print: 4, map: 1 };
/** So many painted pictures are kept: more than are ever seen at once. */
const MOST_KEPT = 48;

/** How the sheets seen from across the camp are painted, in pixels: as `parchmentBoard.css` lays out those on the page, each line in the cut of the quill's letters that is as many pixels large. */
const FROM_AFAR: Unwritten = {
  wide: 144,
  pointsPerUnit: 1,
  margin: 13,
  top: 19,
  foot: 16,
  gap: 2,
  nail: { down: 9, size: 6 },
  name: { margin: 9, size: 21, step: 20, colour: "#1c110b" },
  prize: { margin: 9, size: 16, step: 17, colour: "#8f2616" },
  sign: { picture: GOLD_PICTURES.fromAfar, high: 13, gap: 2 },
};

/** The sheets as pixel art, in the same pixels as the picture of the camp behind them: parchment and prints brought to a few colours, hung straight, since a pixel lies in rows. */
export class PixelSheets implements SheetDrawing {
  private readonly tools: PaintTools;
  private readonly pixelSize: number;
  /** What has been painted for the page, by picture, kind and size: the same sheets are laid out again and again, and whoever goes to read them waits for the painting. */
  private readonly painted = new Map<string, HTMLCanvasElement>();

  /** `pixelSize`: how many page pixels wide an art pixel is. */
  constructor(tools: PaintTools, pixelSize: number) {
    this.tools = tools;
    this.pixelSize = pixelSize;
  }

  get grain(): Grain {
    return { size: this.pixelSize, isPixelArt: true };
  }

  /** With how large its pixels are. */
  mark(sheet: HTMLElement): () => void {
    sheet.classList.add("in-pixels");
    sheet.style.setProperty("--pixel", `${this.pixelSize}px`);
    return () => {
      sheet.classList.remove("in-pixels");
      sheet.style.removeProperty("--pixel");
    };
  }

  hang(index: number): SheetHang {
    return { ...hangOf(index), tilt: 0 };
  }

  layPaper(sheet: HTMLElement, url: string): () => void {
    const paper = this.canvas(url, "paper", PAINTS.paper);
    paper.classList.add("quest-paper");
    sheet.prepend(paper);
    return () => paper.remove();
  }

  print(url: string): HTMLElement {
    return this.canvas(url, "print", PAINTS.print);
  }

  map(url: string, colours: readonly string[]): Painting {
    const { promise, resolve } = Promise.withResolvers<void>();
    return { element: this.canvas(url, "map", { colours: colours.map(rgbOf) }, resolve), isPainted: promise };
  }

  async mapStrip(url: string, colours: readonly string[], { wide, high }: { readonly wide: number; readonly high: number }, { from, to }: Strip): Promise<Picture | null> {
    const image = await this.tools.loadImage(url);
    const whole = this.paintedOnce(url, image, "map", { colours: colours.map(rgbOf) }, wide, high);
    const context = this.tools.makeCanvas(wide, to - from).getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(whole, 0, -from);
    return pictureOf(context);
  }

  /** Each frame is brought to the same pixels as the map under it, so it covers all of that. */
  film({ from, to, high }: FilmPlace, colours: readonly string[]): Film | null {
    const { makeCanvas } = this.tools;
    const [element, whole, small] = [makeCanvas(1, 1), makeCanvas(1, 1), makeCanvas(1, 1)];
    const [context, wholly, smaller] = [element.getContext("2d"), whole.getContext("2d"), small.getContext("2d", { willReadFrequently: true })];
    if (!context || !wholly || !smaller) return null;
    const paints: Paints = { ink: INK, colours: colours.map(rgbOf) };
    return {
      element,
      show: (frame) => {
        const room = this.roomOf(element);
        if (room.wide < 1 || room.high < 1) return;
        if (element.width !== room.wide || element.height !== room.high) Object.assign(element, { width: room.wide, height: room.high });
        const [top, foot] = [Math.floor((from / high) * room.high), Math.ceil((to / high) * room.high)];
        Object.assign(whole, { width: frame.width, height: frame.height });
        layPicture(wholly, frame);
        Object.assign(small, { width: room.wide, height: foot - top });
        smaller.imageSmoothingQuality = "high";
        smaller.drawImage(whole, 0, (from / high) * room.high - top, room.wide, ((to - from) / high) * room.high);
        const seen = smaller.getImageData(0, 0, small.width, small.height);
        layPicture(context, pixelled({ width: seen.width, height: seen.height, pixels: seen.data }, 1, paints), top);
      },
    };
  }

  /** How many of its own pixels the page gives a canvas room for. */
  private roomOf(canvas: HTMLCanvasElement): { readonly wide: number; readonly high: number } {
    return { wide: Math.round(canvas.clientWidth / this.pixelSize), high: Math.round(canvas.clientHeight / this.pixelSize) };
  }

  strip(missions: readonly MissionCardModel[], pictures: MissionPictures): Promise<SheetStrip | null> {
    const style = inFonts(FROM_AFAR, { name: "--pixel-quill-21", prize: "--pixel-quill-16" });
    return paintedStrip(missions, pictures, this, { ...style, finish: (picture, kind, { wide, high }) => this.pixelArt(picture, kind, PAINTS[kind], wide, high) }, this.tools);
  }

  /** A canvas that shows a picture as pixel art, in as many pixels as the page gives it room for; `isThere` is called each time it was painted, or if it can't be. */
  private canvas(url: string, kind: Painted, paints: Paints, isThere: () => void = () => undefined): HTMLCanvasElement {
    const canvas = this.tools.makeCanvas(1, 1);
    canvas.setAttribute("aria-hidden", "true");
    const draw = (image: HTMLImageElement) => {
      const room = this.roomOf(canvas);
      if (room.wide < 1 || room.high < 1 || (room.wide === canvas.width && room.high === canvas.height)) return;
      Object.assign(canvas, { width: room.wide, height: room.high });
      const context = canvas.getContext("2d");
      const scale = kind !== "print" ? null : Math.min(room.wide / image.naturalWidth, room.high / image.naturalHeight);
      const size = scale === null ? room : { wide: Math.max(1, Math.round(image.naturalWidth * scale)), high: Math.max(1, Math.round(image.naturalHeight * scale)) };
      context?.drawImage(this.paintedOnce(url, image, kind, paints, size.wide, size.high), Math.round((room.wide - size.wide) / 2), Math.round((room.high - size.high) / 2));
      isThere();
    };
    this.tools.loadImage(url).then((image) => {
      // As high as the print is, where the sheet leaves that open: a canvas that isn't drawn yet would be square.
      if (kind === "print") canvas.style.aspectRatio = String(image.naturalWidth / image.naturalHeight);
      new ResizeObserver(() => draw(image)).observe(canvas);
    }).catch((error: unknown) => {
      console.warn("A sheet couldn't be drawn in pixels", error);
      isThere();
    });
    return canvas;
  }

  /** The same as `pixelArt`, painted only the first time it is asked for. */
  private paintedOnce(url: string, picture: CanvasImageSource, kind: Painted, paints: Paints, wide: number, high: number): HTMLCanvasElement {
    const key = [url, kind, wide, high].join(" ");
    const art = this.painted.get(key) ?? this.pixelArt(picture, kind, paints, wide, high);
    if (this.painted.size >= MOST_KEPT) this.painted.clear();
    this.painted.set(key, art);
    return art;
  }

  /** A picture as pixel art so many pixels wide and high. */
  private pixelArt(picture: CanvasImageSource, kind: Painted, paints: Paints, wide: number, high: number): HTMLCanvasElement {
    const { makeCanvas } = this.tools;
    const across = LOOKED_AT[kind];
    const large = makeCanvas(wide * across, high * across);
    const art = makeCanvas(wide, high);
    const [from, to] = [large.getContext("2d", { willReadFrequently: true }), art.getContext("2d")];
    if (!from || !to) return art;
    from.imageSmoothingQuality = "high";
    from.drawImage(picture, 0, 0, large.width, large.height);
    const seen = from.getImageData(0, 0, large.width, large.height);
    const { pixels } = pixelled({ width: large.width, height: large.height, pixels: seen.data }, across, paints);
    layPicture(to, { width: wide, height: high, pixels });
    return art;
  }
}
