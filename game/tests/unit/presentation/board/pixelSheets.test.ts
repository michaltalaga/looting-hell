// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ParchmentBoard } from "../../../../src/presentation/dom/board/parchmentBoard";
import { PixelSheets } from "../../../../src/presentation/dom/board/pixelSheets";
import { SmoothSheets } from "../../../../src/presentation/dom/board/sheetDrawing";
import { hangOf } from "../../../../src/presentation/dom/board/sheetHang";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { mission } from "../camp/campFixtures";
import { recordingContext, recordingTools } from "./sheetFixtures";

const PIXEL = 3;
const settled = () => new Promise((resolve) => setTimeout(resolve));

/** Has every element take up this much of the page, and tells those watched so. */
let room = { wide: 0, high: 0 };
let resized: (() => void)[] = [];

beforeEach(() => {
  resized = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly tell: () => void;
      constructor(tell: () => void) {
        this.tell = tell;
      }
      observe(): void {
        resized.push(this.tell);
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => room.wide);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => room.high);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sizeNow = (canvas: HTMLElement) => canvas instanceof HTMLCanvasElement && [canvas.width, canvas.height];

describe("the missions' sheets as pixel art", () => {
  it("draws a print in as many art pixels as the page has room for, and anew when that changes", async () => {
    const { context, drawn } = recordingContext();
    const print = new PixelSheets(recordingTools(context).paint, PIXEL).print("vault.webp");
    await settled();
    const say = (wide: number, high: number) => {
      room = { wide, high };
      for (const tell of resized) tell();
    };
    say(0, 0);
    expect(drawn).toHaveLength(0);
    say(300, 210);
    expect(sizeNow(print)).toEqual([100, 70]);
    const before = drawn.length;
    say(300, 210);
    expect(drawn).toHaveLength(before);
    say(150, 90);
    expect(sizeNow(print)).toEqual([50, 30]);
  });

  it("paints a map in the colours it is given alone, those nearest to its own", async () => {
    const { context, painted } = recordingContext([120, 40, 20, 255]);
    const [blood, smoke] = ["#6e2319", "#5a5f64"] as const;
    room = { wide: 30, high: 15 };
    new PixelSheets(recordingTools(context).paint, PIXEL).map("hell.webp", [smoke, blood]);
    await settled();
    for (const tell of resized) tell();
    const points = painted.at(-1)?.data ?? [];
    expect(points).toHaveLength(10 * 5 * 4);
    for (let at = 0; at < points.length; at += 4) expect([...points.slice(at, at + 3)]).toEqual([0x6e, 0x23, 0x19]);
  });

  it.each([["as pixel art", PixelSheets], ["as it was painted", SmoothSheets]] as const)("gives a strip of a map %s, as large as it is asked for, but none in a browser that draws nothing", async (_, Sheets) => {
    const { paint, made } = recordingTools(recordingContext().context);
    const size = { wide: 20, high: 40 } as const;
    expect(await new Sheets(paint, PIXEL).mapStrip("hell.webp", ["#6e2319"], size, { from: 10, to: 25 })).not.toBeNull();
    expect(sizeNow(made.at(-1)!)).toEqual([size.wide, 15]);
    expect(await new Sheets(recordingTools(null).paint, PIXEL).mapStrip("hell.webp", ["#6e2319"], size, { from: 0, to: 10 })).toBeNull();
  });

  it("shows a film over a map in the map's own pixels, and only where the film lies", () => {
    const { context, painted } = recordingContext([120, 40, 20, 255]);
    const { paint } = recordingTools(context);
    room = { wide: 60, high: 60 };
    const film = new PixelSheets(paint, PIXEL).film({ from: 50, to: 75, high: 100 }, ["#6e2319"]);
    film?.show({ width: 200, height: 50, pixels: new Uint8ClampedArray(200 * 50 * 4) });
    expect(sizeNow(film!.element)).toEqual([20, 20]);
    expect([painted.at(-1)?.width, painted.at(-1)?.height]).toEqual([20, 5]);
    expect([...(painted.at(-1)?.data.slice(0, 3) ?? [])]).toEqual([0x6e, 0x23, 0x19]);
  });

  it("is as high as its picture where the sheet leaves that open, with no bare parchment over and under it", async () => {
    const { paint } = recordingTools(recordingContext().context);
    const picture = Object.assign(new Image(), { width: 760, height: 380 });
    Object.defineProperties(picture, { naturalWidth: { value: 760 }, naturalHeight: { value: 380 } });
    const print = new PixelSheets({ ...paint, loadImage: () => Promise.resolve(picture) }, PIXEL).print("vault.webp");
    await settled();
    expect(Number.parseFloat(print.style.aspectRatio)).toBe(2);
  });

  it("paints a print once for each size it is seen in, however often its sheet is laid out", async () => {
    const { paint, made } = recordingTools(recordingContext().context);
    const sheets = new PixelSheets(paint, PIXEL);
    room = { wide: 300, high: 210 };
    const laidOut = async () => {
      resized = [];
      sheets.print("vault.webp");
      await settled();
      const before = made.length;
      for (const tell of resized) tell();
      return made.length - before;
    };
    expect(await laidOut()).toBeGreaterThan(0);
    expect(await laidOut()).toBe(0);
    room = { wide: 150, high: 90 };
    expect(await laidOut()).toBeGreaterThan(0);
  });

  it("says so and leaves the sheet as it is when a picture can't be loaded", async () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { paint } = recordingTools(recordingContext().context);
    new PixelSheets({ ...paint, loadImage: () => Promise.reject(new Error("gone")) }, PIXEL).print("vault.webp");
    await settled();
    expect(warned).toHaveBeenCalledOnce();
  });

  it("hangs sheets straight, in the order and height of the others, on a paper of their own", () => {
    const sheets = new PixelSheets(recordingTools(recordingContext().context).paint, PIXEL);
    expect(sheets.hang(1)).toEqual({ ...hangOf(1), tilt: 0 });
    const sheet = document.createElement("article");
    sheets.layPaper(sheet, "parchment.webp");
    expect(sheet.querySelector(".quest-paper")).not.toBeNull();
  });

  it("paints them for a board in a scene with the same words, but its own pixels", async () => {
    const { context, written } = recordingContext();
    const { paint, asked, made } = recordingTools(context);
    const strip = await new PixelSheets(paint, PIXEL).strip([mission("mill"), mission("vault")], new Map([["vault", "vault.webp"]]));
    expect(asked).toContain("vault.webp");
    expect(strip?.hangs.map(({ tilt }) => tilt)).toEqual([0, 0]);
    expect(written.map(({ words }) => words).join(" ")).toContain("10");
    // Letters are drawn pixel by pixel, so each line begins at a whole one.
    for (const { x, y } of written) expect([x, y].every(Number.isInteger)).toBe(true);
    expect(made.length).toBeGreaterThan(1);
  });

  it("are what the board draws from then on, once the player has changed the look", () => {
    const { paint } = recordingTools(recordingContext().context);
    const drawings = [new SmoothSheets(paint), new PixelSheets(paint, PIXEL)];
    let chosen = 0;
    const board = new ParchmentBoard(new Map(), () => drawings[chosen] ?? new SmoothSheets(paint));
    const model = { heading: "Missions", missions: [], none: "Nothing now", back: { label: "Back to camp", enabled: true, intent: { type: "goTo", phase: "camp" } } };
    const classOf = () => elementOf(board.notice(mission("mill"), null)).classList.contains("in-pixels");
    expect(elementOf(board.board(model as never, () => undefined).piece).querySelector(".quest-sheets")?.textContent).toBe("Nothing now");
    expect(classOf()).toBe(false);
    chosen = 1;
    expect(classOf()).toBe(true);
  });
});
