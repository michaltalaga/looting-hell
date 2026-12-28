import type { FramePace } from "../../../camp/framePace";
import type { Picture } from "../../../picture";
import type { PaintTools } from "../../board/sheetDrawing";
import type { MapBand, MapHand, NewOnMap } from "../mapHand";
import type { MapPicture } from "../mapPicture";
import { LevelDrawing } from "./levelDrawing";
import { Unfinished } from "./unfinished";

/** What a page draws a map with. */
export interface HandTools extends PaintTools {
  /** Calls back before the page is drawn next, with the time in milliseconds. */
  readonly nextFrame: (callback: (now: number) => void) => void;
  readonly pace: FramePace;
  /** Whether the player wants nothing to move: then nothing is drawn before their eyes. */
  readonly isStill: () => boolean;
  /** Told each time the quill goes over the parchment for a while. */
  readonly scratches: () => void;
}

/** What comes next is worked out only once the map has been taken out, in milliseconds: until then the page has enough to do. */
const ONCE_IT_LIES = 1100;

/** Draws what the band has found out with a quill: the lines first, then the colours soak in, and last the level's name. A click or a key has it all there at once. */
export class QuillHand implements MapHand {
  private readonly tools: HandTools;
  /** What is ready to be drawn, by its picture and band. */
  private readonly ready = new Map<string, Promise<Unfinished | null>>();

  constructor(tools: HandTools) {
    this.tools = tools;
  }

  prepare(picture: MapPicture, band: MapBand): void {
    if (!this.tools.isStill()) setTimeout(() => void this.unfinished(picture, band), ONCE_IT_LIES);
  }

  put(what: NewOnMap): void {
    if (this.tools.isStill()) return;
    const drawing = new LevelDrawing(what, this.tools);
    this.unfinished(what.picture, what.band).then((unfinished) => drawing.begin(unfinished), () => drawing.finish());
  }

  private unfinished(picture: MapPicture, band: MapBand): Promise<Unfinished | null> {
    const key = [picture.url, band.from, band.to].join(" ");
    const made = this.ready.get(key) ?? this.make(picture, band);
    this.ready.set(key, made);
    made.catch(() => this.ready.delete(key));
    return made;
  }

  private async make({ url, bareUrl, wide }: MapPicture, band: MapBand): Promise<Unfinished | null> {
    const [finished, bare] = (await Promise.all([url, bareUrl].map((each) => this.tools.loadImage(each)))).map((image) => this.cut(image, wide, band));
    return finished && bare ? new Unfinished(finished, bare) : null;
  }

  /** The part of a picture that lies in this band; null in a browser that draws none. */
  private cut(image: HTMLImageElement, wide: number, { from, to }: MapBand): Picture | null {
    const context = this.tools.makeCanvas(wide, to - from).getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, from, wide, to - from, 0, 0, wide, to - from);
    const { width, height, data } = context.getImageData(0, 0, wide, to - from);
    return { width, height, pixels: data };
  }
}
