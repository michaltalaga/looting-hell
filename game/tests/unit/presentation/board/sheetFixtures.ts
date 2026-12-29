import type { WaysOnViews } from "../../../../src/presentation/camp/campScreen";
import type { MissionPictures } from "../../../../src/presentation/board/missionBoardView";
import { ParchmentBoard } from "../../../../src/presentation/dom/board/parchmentBoard";
import type { PaintTools } from "../../../../src/presentation/dom/board/sheetDrawing";
import { SmoothSheets } from "../../../../src/presentation/dom/board/sheetDrawing";
import type { MapHand } from "../../../../src/presentation/dom/map/mapHand";
import { MapOver } from "../../../../src/presentation/dom/map/mapOver";
import { PaintedMap } from "../../../../src/presentation/dom/map/paintedMap";

/** Tools with which nothing can be painted, for tests that paint nothing. */
const NONE: PaintTools = {
  makeCanvas: () => Object.assign(document.createElement("canvas"), { getContext: () => null }),
  loadImage: () => Promise.reject(new Error("no pictures here")),
};

/** The missions' board with its sheets as they are in ordinary 3D. */
export function parchments(pictures: MissionPictures = new Map(), tools: PaintTools = NONE): ParchmentBoard {
  return new ParchmentBoard(pictures, () => new SmoothSheets(tools));
}

/** Where anything is on `paintedMap`: all in one spot, whichever level it is, but each level with a picture of its own. */
const ONE_PLACE = new Proxy({}, { get: (_, id) => ({ url: `${String(id)}.webp`, begins: 10, outline: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], name: { x: 5, y: 5, wide: 50 }, mark: { x: 5, y: 5 }, foot: 20 + String(id).length, roll: 8 }) });

/** A map of hell drawn as in ordinary 3D that has a place for whatever it is asked for, drawn on by `hand`. */
export function paintedMap(hand: MapHand | null = null, missions = parchments()): PaintedMap {
  return new PaintedMap({ rollUrl: "roll.webp", wide: 100, high: 50, colours: [], levels: ONE_PLACE, districts: ONE_PLACE }, () => new SmoothSheets(NONE), missions, hand);
}

/** The ways on from the camp: the missions' board, and such a map. */
export function waysOn(missions = parchments()): WaysOnViews {
  return { missions, map: new MapOver(paintedMap(null, missions)) };
}

/** How wide a letter is on the stand-in canvas, in pixels. */
const LETTER = 10;

export interface RecordingContext {
  readonly context: CanvasRenderingContext2D;
  readonly drawn: readonly unknown[];
  readonly written: readonly { readonly words: string; readonly x: number; readonly y: number }[];
  /** What was painted point by point. */
  readonly painted: readonly ImageData[];
}

/** A canvas's context that writes down what is drawn and written with it; whatever is read back from it is `points` of one colour. */
export function recordingContext(point: readonly [number, number, number, number] = [120, 40, 20, 255]): RecordingContext {
  const drawn: unknown[] = [];
  const written: { words: string; x: number; y: number }[] = [];
  const painted: ImageData[] = [];
  const known: Readonly<Record<string, unknown>> = {
    drawImage: (image: unknown) => drawn.push(image),
    fillText: (words: string, x: number, y: number) => written.push({ words, x, y }),
    measureText: (words: string) => ({ width: words.length * LETTER }),
    getImageData: (_x: number, _y: number, wide: number, high: number) => ({ width: wide, height: high, data: Uint8ClampedArray.from({ length: wide * high * 4 }, (_, index) => point[index % 4] ?? 0) }),
    putImageData: (picture: ImageData) => painted.push(picture),
    createImageData: (wide: number, high: number) => ({ width: wide, height: high, data: new Uint8ClampedArray(wide * high * 4) }),
  };
  const context = new Proxy({}, { get: (_, name) => known[String(name)] ?? (() => undefined), set: () => true }) as unknown as CanvasRenderingContext2D;
  return { context, drawn, written, painted };
}

/** Tools that write down which pictures were asked for and how large canvases were made. */
export function recordingTools(context: CanvasRenderingContext2D | null): { readonly paint: PaintTools; readonly asked: readonly string[]; readonly made: readonly HTMLCanvasElement[] } {
  const asked: string[] = [];
  const made: HTMLCanvasElement[] = [];
  const paint: PaintTools = {
    makeCanvas(wide, high) {
      const canvas = Object.assign(document.createElement("canvas"), { width: wide, height: high, getContext: () => context }) as HTMLCanvasElement;
      made.push(canvas);
      return canvas;
    },
    loadImage(url) {
      asked.push(url);
      const image = Object.assign(new Image(), { alt: url });
      Object.defineProperties(image, { naturalWidth: { value: 200 }, naturalHeight: { value: 100 } });
      return Promise.resolve(image);
    },
  };
  return { paint, asked, made };
}
