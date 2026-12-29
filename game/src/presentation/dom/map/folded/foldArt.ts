import type { Picture } from "../../../picture";
import { canvasWith } from "../../board/layPicture";
import type { Grain, PaintTools, SheetDrawing } from "../../board/sheetDrawing";
import type { MapPicture } from "../mapPicture";
import { crease } from "./crease";
import { edgeShadow, flap } from "./flap";
import { FoldLines } from "./foldLines";
import type { BrokenSeal } from "./shards";
import { brokenSeal } from "./shards";
import { stampedWax } from "./stampedWax";

/** What is folded up at a fold, as it lies there. */
export interface Parcel {
  /** The outside of it alone. */
  readonly outside: HTMLCanvasElement;
  /** With the shadow it throws, and what shows of its other layers at its sides: so much wider at each, and so much higher over it. */
  readonly lying: HTMLCanvasElement;
  readonly beside: number;
  readonly above: number;
}

/** A trace of a fold over the sheet: its row `middle` lies on the fold. */
export interface CreaseTrace {
  readonly canvas: HTMLCanvasElement;
  readonly middle: number;
}

/** A seal as it lies on a map. */
export interface Wax {
  readonly picture: Picture;
  /** With its shadow, and so much room for that round it. */
  readonly lying: HTMLCanvasElement;
  readonly round: number;
}

/** What is folded away inside a parcel shows at its sides, darker, as no two of its layers lie quite alike: so far aside, in the map's points, and so light. */
const LAYERS = [
  { x: -2.4, y: -1.2, light: 0.55 },
  { x: 2.4, y: 2.4, light: 0.42 },
] as const;
/** How far below a seal its shadow lies, and how soft it is in a look that has soft ones, in the map's points. */
const WAX_SHADOW = { below: 7, soft: 6, colour: "rgb(0 0 0 / 0.38)" } as const;
/** A crease ends so far from either side of the sheet. */
const CREASE_ENDS = 8;

/** Everything of a map that is folded, sealed or was folded once, as large as the map lies on the page: each made only once, as whoever swings a fold down has no time to make it. */
export class FoldArt {
  readonly lines: FoldLines;
  readonly grain: Grain;
  private readonly picture: MapPicture;
  private readonly drawing: SheetDrawing;
  private readonly tools: PaintTools;
  private readonly made = new Map<string, unknown>();

  /** `across`: how wide the map is on the page, in its pixels. */
  constructor(picture: MapPicture, across: number, drawing: SheetDrawing, tools: PaintTools) {
    this.picture = picture;
    this.drawing = drawing;
    this.tools = tools;
    this.grain = drawing.grain;
    this.lines = new FoldLines(picture, across, this.grain);
  }

  /** What is folded up at this fold: none of it is drawn on yet, so all there is to see is the back of bare parchment. */
  parcel(at: number): Promise<Parcel> {
    return this.once(`parcel ${at}`, async () => {
      const shape = { scale: this.lines.scale, which: at, isPixelArt: this.grain.isPixelArt };
      const outside = this.canvas(flap(turnedOver(await this.panel(at)), shape));
      const shadow = edgeShadow(this.lines.wide, shape);
      const beside = Math.ceil(LAYERS[1].x * this.lines.scale);
      const lying = this.tools.makeCanvas(outside.width + 2 * beside, shadow.above + outside.height + beside);
      const context = contextOf(lying);
      context.drawImage(this.canvas(shadow.picture), beside, 0);
      for (const { x, y, light } of LAYERS) {
        context.filter = `brightness(${light})`;
        context.drawImage(outside, beside + this.nudge(x), shadow.above + this.nudge(y));
      }
      context.filter = "none";
      context.drawImage(outside, beside, shadow.above);
      return { outside, lying, beside, above: shadow.above };
    });
  }

  /** The other side of the panel at this fold, with the next one folded over it, which lay inside until now. */
  inside(at: number): Promise<HTMLCanvasElement> {
    return this.once(`inside ${at}`, async () => {
      const inside = this.canvas(await this.panel(at));
      const next = this.lines.fold(at + 1);
      if (!next) return inside;
      const { lying, beside, above } = await this.parcel(at + 1);
      const context = contextOf(inside);
      // The next fold is round, and there is nothing under it.
      context.clearRect(0, inside.height - this.lines.rounded, inside.width, this.lines.rounded);
      context.drawImage(lying, -beside, inside.height - (next.foot - next.top) - above);
      return inside;
    });
  }

  /** The trace that this fold leaves on the sheet once it is undone. */
  crease(at: number): CreaseTrace {
    return this.once(`crease ${at}`, () => {
      const { picture, middle } = crease(this.lines.wide - 2 * this.creaseEnds, this.lines.scale, at, this.grain.isPixelArt);
      return { canvas: this.canvas(picture), middle };
    });
  }

  get creaseEnds(): number {
    return this.lines.points(CREASE_ENDS);
  }

  /** The seal on this fold; black with soot, whichever it is, while nobody knows what breaks it. */
  wax(at: number, isKnown: boolean): Promise<Wax> {
    return this.once(isKnown ? `wax ${at}` : "soot", async () => {
      const { size } = this.lines.wax;
      const seal = isKnown ? (this.levels[at]?.fold?.seal ?? null) : null;
      const picture = this.grain.isPixelArt ? stampedWax(seal?.sign ?? null, size) : await this.photograph(seal?.url ?? this.picture.wax.sootyUrl, size);
      const [below, soft] = [this.lines.points(WAX_SHADOW.below), this.grain.isPixelArt ? 0 : this.lines.points(WAX_SHADOW.soft)];
      const round = below + 2 * soft;
      const lying = this.tools.makeCanvas(size + 2 * round, size + 2 * round);
      const context = contextOf(lying);
      Object.assign(context, { shadowColor: WAX_SHADOW.colour, shadowOffsetY: below, shadowBlur: soft });
      context.drawImage(this.canvas(picture), round, round);
      return { picture, lying, round };
    });
  }

  /** How the seal on this fold breaks. */
  broken(at: number): Promise<BrokenSeal> {
    return this.once(`broken ${at}`, async () => brokenSeal((await this.wax(at, true)).picture));
  }

  /** Has all of it made that is seen as this fold is undone, a bit at a time, so that nothing on the page stops for it. */
  async getReady(at: number): Promise<void> {
    const next = this.levels[at + 1];
    const { wide, high } = this.lines;
    const steps: readonly (() => unknown)[] = [
      () => this.broken(at),
      () => this.lines.fold(at + 1) && this.parcel(at + 1),
      () => this.inside(at),
      () => this.crease(at),
      () => next && this.drawing.mapStrip(next.url, this.picture.colours, { wide, high }, { from: 0, to: 1 }),
    ];
    for (const step of steps) {
      await step();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  private get levels() {
    return Object.values(this.picture.levels);
  }

  /** What the panel at this fold shows once it hangs down: nothing yet. It is as high as what is folded there. */
  private async panel(at: number): Promise<Picture> {
    const { wide, high } = this.lines;
    const { top, foot } = this.lines.fold(at) as { top: number; foot: number };
    const from = Math.min(foot, high - (foot - top));
    return there(await this.drawing.mapStrip(this.levels[at]?.url ?? "", this.picture.colours, { wide, high }, { from, to: from + foot - top }));
  }

  private async photograph(url: string, size: number): Promise<Picture> {
    const image = await this.tools.loadImage(url);
    const context = contextOf(this.tools.makeCanvas(size, size));
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, size, size);
    return { width: size, height: size, pixels: context.getImageData(0, 0, size, size).data };
  }

  /** In pixel art a layer that shows at all does so by one pixel. */
  private nudge(by: number): number {
    return this.grain.isPixelArt ? Math.sign(by) : by * this.lines.scale;
  }

  private canvas(picture: Picture): HTMLCanvasElement {
    return there(canvasWith(picture, this.tools.makeCanvas));
  }

  private once<Made>(name: string, make: () => Made): Made {
    const made = (this.made.get(name) as Made | undefined) ?? make();
    this.made.set(name, made);
    if (made instanceof Promise) made.catch(() => this.made.delete(name));
    return made;
  }
}

/** Whoever makes any of this has asked before whether the browser draws at all. */
function there<Thing>(thing: Thing | null): Thing {
  if (thing === null) throw new Error("This browser draws no pictures");
  return thing;
}
const contextOf = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => there(canvas.getContext("2d"));

/** A picture with what was its foot at the top. */
function turnedOver({ width, height, pixels }: Picture): Picture {
  const turned = new Uint8ClampedArray(pixels.length);
  const row = width * 4;
  for (let at = 0; at < height; at += 1) turned.set(pixels.subarray(at * row, (at + 1) * row), (height - 1 - at) * row);
  return { width, height, pixels: turned };
}
