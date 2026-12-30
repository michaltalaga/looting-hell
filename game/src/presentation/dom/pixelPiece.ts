import type { Unsubscribe } from "../../domain/ports/eventBus";
import { rgbOf } from "../picture";
import { pageTools } from "./board/pageTools";
import { pixelled } from "./board/pixels";
import type { PaintTools } from "./board/sheetDrawing";
import { listenForMark } from "./markLook";
import "./pixelPiece.css";

/** What a torn sheet is brought to as pixel art: parchment from where the light falls on it to its burnt edge, and the rust and iron of its nails. */
const SHEET = ["#d3c8b0", "#c4b99f", "#b3a78c", "#a09377", "#857860", "#665944", "#43372a", "#231a13", "#0f0a07", "#5c4034", "#8a6a58"].map(rgbOf);

/** A nail as pixel art, seen from the front and lit from the left, as the painted one turns to a blot this small: rows of its colours, a dot for nothing. */
const NAIL = { rows: [".ddd.", "dlrrd", "drrrd", "drrkd", ".ddk.", "...kk"], colours: { d: "#160e0a", l: "#b39a86", r: "#6f4f3f", k: "#231a13" } } as const;
/** Where a nail is in a piece's corner, as shares of that. */
const NAILED = { across: 0.45, down: 0.34 } as const;

/** How a piece of the UI kit lies round what wears it, in page pixels but for its corners, which are in the picture's own points. */
interface Worn {
  readonly url: string;
  readonly corner: number;
  readonly wide: number;
  readonly reach: number;
  /** How many page pixels wide an art pixel is. */
  readonly pixel: number;
}

const TOOLS = pageTools();

/** What the class of something drawn so is, by which its style leaves the sheet out. */
const DRAWN = "piece-in-pixels";

/**
 * Where the game is drawn in pixel art, draws the sheet that something wears in the same pixels as everybody on it,
 * whatever its size; in ordinary 3D it stays as its style has it. What it wears is read from that style, anew whenever the
 * game's look changes. Returns what stops it.
 */
export function sheetInPixels(element: HTMLElement, { makeCanvas, loadImage }: PaintTools = TOOLS): Unsubscribe {
  const canvas = makeCanvas(1, 1);
  canvas.className = "pixel-sheet";
  canvas.setAttribute("aria-hidden", "true");
  let worn: Worn | null | undefined;
  const draw = async () => {
    if (!element.isConnected) return;
    const wears = worn ??= wornBy(element);
    if (!wears) return;
    const picture = await loadImage(wears.url);
    if (worn !== wears || !paint(canvas, picture, wears, { width: element.offsetWidth, height: element.offsetHeight })) return;
    if (canvas.parentNode !== element) element.prepend(canvas);
    element.classList.add(DRAWN);
  };
  const drawAgain = () => void draw().catch((error: unknown) => console.warn("A sheet couldn't be drawn in pixels", error));
  const sizes = new ResizeObserver(drawAgain);
  // Its whole box, as a sheet also changes size by the room round its words alone.
  sizes.observe(element, { box: "border-box" });
  const leaveLook = listenForMark(element.ownerDocument.documentElement, () => {
    // Its style says what it wears only while nothing is drawn in place of that.
    worn = undefined;
    canvas.remove();
    element.classList.remove(DRAWN);
    drawAgain();
  });
  return () => {
    sizes.disconnect();
    leaveLook();
  };
}

/** Null for something that wears no piece, or not in pixel art. */
function wornBy(element: HTMLElement): Worn | null {
  const style = getComputedStyle(element);
  const url = /url\("?([^")]+)"?\)/.exec(style.borderImageSource)?.[1];
  const pixel = Number.parseFloat(style.getPropertyValue("--art-pixel"));
  if (!url || !(pixel > 0)) return null;
  return { url, pixel, corner: Number.parseFloat(style.borderImageSlice), wide: Number.parseFloat(style.borderImageWidth), reach: Number.parseFloat(style.borderImageOutset) };
}

/** Paints a piece round something of this size: its corners as they are and all between them stretched, each art pixel the mean of what it covers, brought to a few colours. */
function paint(canvas: HTMLCanvasElement, picture: HTMLImageElement, { corner, wide, reach, pixel }: Worn, { width, height }: { readonly width: number; readonly height: number }): boolean {
  const [across, down] = [width, height].map((length) => Math.round((length + 2 * reach) / pixel)) as [number, number];
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || across < 1 || down < 1) return false;
  Object.assign(canvas, { width: across, height: down });
  Object.assign(canvas.style, { width: `${across * pixel}px`, height: `${down * pixel}px`, left: `${-reach}px`, top: `${-reach}px` });
  context.imageSmoothingQuality = "high";
  const edge = Math.min(Math.round(wide / pixel), Math.floor(down / 2));
  const parts = (length: number, end: number) => [[0, end], [end, length - 2 * end], [length - end, end]] as const;
  for (const [fromLeft, fromWide, toLeft, toWide] of paired(parts(picture.naturalWidth, corner), parts(across, edge))) {
    for (const [fromTop, fromHigh, toTop, toHigh] of paired(parts(picture.naturalHeight, corner), parts(down, edge))) {
      if (toWide > 0 && toHigh > 0) context.drawImage(picture, fromLeft, fromTop, fromWide, fromHigh, toLeft, toTop, toWide, toHigh);
    }
  }
  const { pixels } = pixelled({ width: across, height: down, pixels: context.getImageData(0, 0, across, down).data }, 1, { colours: SHEET });
  const made = context.createImageData(across, down);
  made.data.set(pixels);
  context.putImageData(made, 0, 0);
  const [inwards, under] = [Math.round(edge * NAILED.across), Math.round(edge * NAILED.down)];
  const nailWide = NAIL.rows[0].length;
  for (const left of [inwards, across - inwards - nailWide]) for (const top of [under, down - under - NAIL.rows.length]) hammerIn(context, left, top);
  return true;
}

function hammerIn(context: CanvasRenderingContext2D, left: number, top: number): void {
  NAIL.rows.forEach((row, y) =>
    row.split("").forEach((letter, x) => {
      if (letter === ".") return;
      context.fillStyle = NAIL.colours[letter as keyof typeof NAIL.colours];
      context.fillRect(left + x, top + y, 1, 1);
    })
  );
}

/** Each part of the picture with the part of the page it goes to. */
const paired = (from: readonly (readonly [number, number])[], to: readonly (readonly [number, number])[]) => from.map(([start, size], index) => [start, size, ...(to[index] ?? [0, 0])] as const);
