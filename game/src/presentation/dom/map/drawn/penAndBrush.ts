import type { FramePace } from "../../../camp/framePace";
import type { Picture } from "../../../picture";
import type { PaintTools } from "../../board/sheetDrawing";
import type { Coming, MapChange, MapHand, NewOnMap } from "../mapHand";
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
  /** What each is heard with while it goes over the parchment, called again and again. */
  readonly sounds: { readonly pen: () => void; readonly brush: () => void };
}

const SIMPLY_THERE: Coming = { isHidden: Promise.resolve(), begin: () => undefined };
/** What comes next is worked out only once the map has been taken out, in milliseconds: until then the page has enough to do. */
const ONCE_IT_LIES = 1100;

/** Puts on the map what the band has found out as whoever makes one does: all of it is drawn with a quill first and named, and then painted with a brush. A click or a key has it there at once. */
export class PenAndBrush implements MapHand {
  private readonly tools: HandTools;
  /** What is ready to be drawn, by its pictures. */
  private readonly ready = new Map<string, Promise<Unfinished | null>>();

  constructor(tools: HandTools) {
    this.tools = tools;
  }

  prepare(picture: MapPicture, change: MapChange): void {
    if (!this.tools.isStill()) setTimeout(() => void this.unfinished(picture, change), ONCE_IT_LIES);
  }

  put(what: NewOnMap): Coming {
    if (this.tools.isStill()) return SIMPLY_THERE;
    return new LevelDrawing(what, this.tools, this.unfinished(what.picture, what.change).catch(() => null));
  }

  private unfinished(picture: MapPicture, change: MapChange): Promise<Unfinished | null> {
    const key = [change.was, change.is].join(" ");
    const made = this.ready.get(key) ?? this.make(picture, change);
    this.ready.set(key, made);
    made.catch(() => this.ready.delete(key));
    return made;
  }

  private async make({ wide }: MapPicture, change: MapChange): Promise<Unfinished | null> {
    const [finished, before] = (await Promise.all([change.is, change.was].map((each) => this.tools.loadImage(each)))).map((image) => this.cut(image, wide, change));
    return finished && before ? new Unfinished(finished, before) : null;
  }

  /** The part of a picture that changes; null in a browser that draws none. */
  private cut(image: HTMLImageElement, wide: number, { from, to }: MapChange): Picture | null {
    const context = this.tools.makeCanvas(wide, to - from).getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, from, wide, to - from, 0, 0, wide, to - from);
    const { width, height, data } = context.getImageData(0, 0, wide, to - from);
    return { width, height, pixels: data };
  }
}
