import type { Box } from "../../../space/spot";
import { el } from "../../elements";
import { pixelled } from "../../board/pixels";
import type { Blow } from "../../../battle/blows/blowDrawings";
import type { BlowPicture } from "./blowPicture";
import { dissolved } from "./dissolved";

/** On a screen with finer pixels than this many to one of the page's, a blow is drawn no finer. */
const FINEST = 2;

/** How a blow is drawn on a board: how large beside what it is made for, in squares of how many page pixels where the board is pixel art, and with which font. */
export interface BlowGrain {
  readonly scale: number;
  readonly squares: number | undefined;
  readonly font: string;
}

/** The small canvas that one blow is drawn on, over the board. */
export class BlowCanvas {
  readonly element: HTMLCanvasElement;
  private readonly picture: BlowPicture;
  private readonly blow: Blow;
  private readonly within: Box;
  private readonly grain: BlowGrain;
  /** How many of the canvas's pixels one of the page's holds. */
  private readonly fine: number;
  private readonly context: CanvasRenderingContext2D | null;

  constructor(picture: BlowPicture, blow: Blow, grain: BlowGrain) {
    this.picture = picture;
    this.blow = blow;
    this.grain = grain;
    const { left, top, right, bottom } = this.within = picture.within(blow);
    this.element = el("canvas", { className: "blow-mark", attrs: { role: "img", "aria-label": picture.says(blow), "data-testid": "blow-mark" } });
    this.fine = grain.squares ? 1 / grain.squares : Math.min(FINEST, this.element.ownerDocument.defaultView?.devicePixelRatio ?? 1);
    this.element.width = Math.ceil((right - left) * grain.scale * this.fine);
    this.element.height = Math.ceil((bottom - top) * grain.scale * this.fine);
    this.element.style.width = `${this.element.width / this.fine}px`;
    this.element.style.height = `${this.element.height / this.fine}px`;
    this.element.classList.toggle("in-squares", grain.squares !== undefined);
    this.context = this.element.getContext("2d", { willReadFrequently: grain.squares !== undefined });
  }

  /** Draws the blow as it is this long after it landed, which was at this spot of the page. */
  draw(seconds: number, x: number, y: number): void {
    const { picture, blow, element, fine, context, grain: { scale, squares, font } } = this;
    const { left, top } = this.within;
    // In pixel art it moves by whole squares, so that they lie on those of the board.
    const placed = (at: number) => (squares ? Math.round(at / squares) * squares : at);
    element.style.transform = `translate(${placed(x + left * scale)}px, ${placed(y + top * scale)}px)`;
    const seen = picture.seen(seconds);
    if (!squares) element.style.opacity = String(seen);
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, element.width, element.height);
    context.setTransform(scale * fine, 0, 0, scale * fine, -left * scale * fine, -top * scale * fine);
    picture.draw(context, blow, seconds, font);
    if (squares) this.inSquares(context, seen);
  }

  /** Brings what is drawn to a few flat colours, as pixel art has them. */
  private inSquares(context: CanvasRenderingContext2D, seen: number): void {
    const { width, height } = this.element;
    const drawn = context.getImageData(0, 0, width, height);
    const flat = pixelled({ width, height, pixels: drawn.data }, 1, { colours: this.picture.colours(this.blow) });
    drawn.data.set((seen < 1 ? dissolved(flat, seen) : flat).pixels);
    context.putImageData(drawn, 0, 0);
  }
}
