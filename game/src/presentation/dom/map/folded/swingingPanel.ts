import type { SeenPanel } from "./bend";
import { seenPanel } from "./bend";
import type { CreaseTrace } from "./foldArt";
import { turnedAt } from "./swing";

/** What is seen of a panel as it swings. Its two sides are as wide and high as it is. */
export interface PanelSides {
  readonly outside: HTMLCanvasElement;
  /** What came to light only now. */
  readonly inside: HTMLCanvasElement;
  readonly crease: CreaseTrace;
  readonly creaseEnds: number;
}

/** How much room there is round a panel for what comes nearer to whoever looks at it: at each side, in shares of its width, and over and under the fold it hangs by, in shares of its height. */
const ROOM = { beside: 0.075, over: 1.3, under: 1.15 } as const;
/** The light on it: its outside turns away from it, its inside comes up into it. */
const LIGHT = { dark: 0.62, bright: 0.2 } as const;
/** The shadow under it: so dark, so far down from its free edge for how far that is off the sheet, and all there after so much more. */
const SHADOW = { dark: 0.42, from: 0.55, soft: 0.35 } as const;
/** In pixel art a shade is one of so many. */
const SHADES = 10;

/** One panel of a folded sheet as it swings down on the fold it hangs by, seen from above. */
export class SwingingPanel {
  readonly element: HTMLCanvasElement;
  /** So far the picture stands out at each side of the sheet, and the fold lies so far down in it. */
  readonly beside: number;
  readonly fold: number;
  private readonly sides: PanelSides;
  private readonly isPixelArt: boolean;
  /** The panel is put together here, as its shades are laid on nothing else. */
  private readonly alone: HTMLCanvasElement;

  constructor(sides: PanelSides, isPixelArt: boolean, makeCanvas: (wide: number, high: number) => HTMLCanvasElement) {
    this.sides = sides;
    this.isPixelArt = isPixelArt;
    const { width, height } = sides.outside;
    [this.beside, this.fold] = [Math.ceil(width * ROOM.beside), Math.ceil(height * ROOM.over)];
    [this.element, this.alone] = [0, 1].map(() => makeCanvas(width + 2 * this.beside, this.fold + Math.ceil(height * ROOM.under))) as [HTMLCanvasElement, HTMLCanvasElement];
  }

  /** Shows it so many seconds after it was let go. */
  show(seconds: number): void {
    const [context, alone] = [this.element, this.alone].map((each) => this.cleared(each)) as [CanvasRenderingContext2D, CanvasRenderingContext2D];
    const seen = seenPanel(this.sides.outside.height, (along) => turnedAt(seconds, along));
    this.shadow(context, seen);
    this.panel(alone, seen);
    // The fold shades what hangs below it, but nothing where there is no skin.
    alone.globalCompositeOperation = "source-atop";
    this.shade(alone, seen);
    this.crease(alone);
    context.drawImage(this.alone, 0, 0);
    context.save();
    context.beginPath();
    context.rect(0, 0, this.element.width, this.fold);
    context.clip();
    this.crease(context);
    context.restore();
  }

  private cleared(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = !this.isPixelArt;
    return context;
  }

  /** It keeps the light off the sheet it comes up from. */
  private shadow(context: CanvasRenderingContext2D, { edge }: SeenPanel): void {
    if (edge.out <= 0.5 || edge.down >= 0) return;
    const steps = Math.max(1, Math.round(-edge.down - edge.out * SHADOW.from));
    for (let row = 0; row < steps; row += 1) {
      context.fillStyle = `rgb(26 13 6 / ${SHADOW.dark * Math.min(1, (row + 1) / Math.max(1, edge.out * SHADOW.soft))})`;
      context.fillRect(this.beside, this.fold - steps + row, this.sides.outside.width, 1);
    }
  }

  private panel(context: CanvasRenderingContext2D, { rows }: SeenPanel): void {
    const { outside, inside } = this.sides;
    const { width, height } = outside;
    const whole = (at: number) => (this.isPixelArt ? Math.round(at) : at);
    for (const { row, side, along, nearer } of rows) {
      const from = side === "outer" ? height - along : along;
      const taken = Math.min(height - 1, Math.max(0, this.isPixelArt ? Math.floor(from) : from - 0.5));
      const across = whole(width * nearer);
      context.drawImage(side === "outer" ? outside : inside, 0, taken, width, 1, this.beside + whole((width - across) / 2), this.fold + row, across, 1);
    }
  }

  private shade(context: CanvasRenderingContext2D, { rows }: SeenPanel): void {
    for (const { row, side, turned } of rows) {
      const lean = Math.sin(turned);
      context.fillStyle = side === "outer" ? `rgb(24 12 6 / ${this.stepped(LIGHT.dark * lean)})` : `rgb(255 236 200 / ${this.stepped(LIGHT.bright * lean)})`;
      context.fillRect(0, this.fold + row, this.element.width, 1);
    }
  }

  private crease(context: CanvasRenderingContext2D): void {
    const { crease: { canvas, middle }, creaseEnds } = this.sides;
    context.drawImage(canvas, this.beside + creaseEnds, this.fold - middle);
  }

  private stepped(share: number): number {
    return this.isPixelArt ? Math.round(share * SHADES) / SHADES : share;
  }
}
