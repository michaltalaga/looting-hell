import type { WaysOnViews } from "../../../../src/presentation/camp/campScreen";
import type { MissionPictures } from "../../../../src/presentation/board/missionBoardView";
import { ParchmentBoard } from "../../../../src/presentation/dom/board/parchmentBoard";
import type { PaintTools } from "../../../../src/presentation/dom/board/sheetDrawing";
import { SmoothSheets } from "../../../../src/presentation/dom/board/sheetDrawing";
import type { FoldTools } from "../../../../src/presentation/dom/map/folded/foldedMap";
import type { MapHand } from "../../../../src/presentation/dom/map/mapHand";
import { MapOver } from "../../../../src/presentation/dom/map/mapOver";
import type { LevelPlace, MapPicture } from "../../../../src/presentation/dom/map/mapPicture";
import { PaintedMap } from "../../../../src/presentation/dom/map/paintedMap";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";

/** Tools with which nothing can be painted, for tests that paint nothing. */
const NONE: PaintTools = {
  makeCanvas: () => Object.assign(document.createElement("canvas"), { getContext: () => null }),
  loadImage: () => Promise.reject(new Error("no pictures here")),
};

/** The missions' board with its sheets as they are in ordinary 3D. */
export function parchments(pictures: MissionPictures = new Map(), tools: PaintTools = NONE): ParchmentBoard {
  return new ParchmentBoard(pictures, () => new SmoothSheets(tools));
}

const HELL = LOOTING_HELL.hell ?? [];
/** How far one level is below another on `MAP_PICTURE`, and how much of that is folded up at each. */
const [LEVEL, FOLDED] = [100, 60] as const;
const placeOf = (id: string, depth: number): LevelPlace => {
  const foot = LEVEL * (depth + 1);
  const isLast = depth === HELL.length - 1;
  return { url: `${id}.webp`, begins: foot - LEVEL, foot, name: { x: 5, y: foot - LEVEL / 2, wide: 50 }, ...(!isLast && { fold: { top: foot - FOLDED, seal: { url: `seal-of-${id}.webp`, sign: ["###", "#o#"] } } }) };
};

/** A picture of hell with all of its levels one under another, each but the last with a fold, and all of their districts in one spot. */
export const MAP_PICTURE: MapPicture = {
  wide: 200,
  high: LEVEL * HELL.length,
  wax: { size: 40, over: 10, sootyUrl: "sooty.webp" },
  colours: [],
  levels: Object.fromEntries(HELL.map(({ id }, depth) => [id, placeOf(id, depth)])),
  districts: Object.fromEntries(HELL.flatMap(({ districts }) => districts.map(({ id }) => [id, { outline: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], mark: { x: 5, y: 5 } }]))),
};

/** With these nothing is folded either, and nothing moves. */
const NOTHING_FOLDS: FoldTools = { ...NONE, nextFrame: () => undefined, pace: (apart) => [apart], isStill: () => false, sounds: { wax: () => undefined, skin: () => undefined } };

/** A map of hell drawn as in ordinary 3D, drawn on by `hand`; nothing on it is folded where its tools draw nothing, as these. */
export function paintedMap(hand: MapHand | null = null, missions = parchments(), tools = NOTHING_FOLDS): PaintedMap {
  return new PaintedMap(MAP_PICTURE, () => new SmoothSheets(tools), missions, tools, hand);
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
